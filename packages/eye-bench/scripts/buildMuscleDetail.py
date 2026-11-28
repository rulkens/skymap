"""Generate the extraocular muscles' fine detail map: one tiling RGBA8 PNG the muscle fragment reads once.

The tile spans TILE_MM across the fibres (x, 512 texels) and ALONG_STRETCH times that along them (y, 512
texels), so a texel is 4x longer along than across, like the features. Channels (all data, 128 = zero):
R = slope across the fibres of single fibres ~0.05 mm wide, rounded and creased where two meet, the creases
in runs; G = slope along the fibres of the wet sheath's crinkles across them, 0.05-0.13 mm apart; B = the
occlusion of both sets of creases, 0 open; A = glint mask, small hard specks on fibre and crinkle crests. Each
slope channel is scaled to its own 99.5th percentile, so the shader sets the tilt (muscleFragment.wesl).
Every noise is band-limited white noise filtered in the Fourier domain, so the tile wraps both ways.
Seeded: the same SEED writes the same bytes. [M] numbers are measured on the beef flank photo
(data/raw/eye/reference/muscle-photos/), scaled by its fascicle width to the eye muscle's ~0.8 mm.

/Users/rulkens/miniconda3/bin/python -I packages/eye-bench/scripts/buildMuscleDetail.py data/raw/eye/muscle
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

SEED = 20261128
SIZE = 512
TILE_MM = 1.0  # nominal: the shader's DETAIL_TILE_MM rescales it
ALONG_STRETCH = 4.0  # muscleFragment.wesl DETAIL_STRETCH
FIBRES = 20  # across the tile: 0.05 mm each [S: EOM fibres 0.01-0.05 mm, the surface's ~0.05 M]
FIBRE_WARP = 0.6  # fibres, its noise ~0.15 mm across and 1 mm along [M]
CREASE_RUN_MM = 0.25  # a crease shows in runs: its noise correlates over this along [M: runs ~10 fibres]
CREASE_SHOWN = 0.1  # that noise's offset: about half of each crease shows
# The sheath's finest wrinkles, crinkles across the fibres (the coarser folds are the shader's): per
# octave, noise of this correlation along (mm; zero lines ~4.4 times that apart: 0.13, 0.085, 0.053 mm,
# ratios not whole) and CRINKLE_LENGTH times longer across, leaning this many degrees off square ±
# CRINKLE_LEAN_SPREAD_DEG by region; a crease within CRINKLE_SHARPNESS of its zero line, heights in
# proportion to the octave's scale, the skin bunching in patches; their creases occlude up to
# CRINKLE_OCCLUSION [M: beef flank photo; the owner's relief sample].
CRINKLE_OCTAVES = ((0.03, 15.0), (0.019, -20.0), (0.012, 5.0))
CRINKLE_WEIGHTS = (1.0, 0.8, 0.6)
CRINKLE_LENGTH = 3.5
CRINKLE_LEAN_SPREAD_DEG = 20.0
CRINKLE_LEAN_REGION_MM = (0.25, 0.5)
CRINKLE_SHARPNESS = 0.25
CRINKLE_PATCH_MM = (0.3, 0.6)
CRINKLE_OCCLUSION = 0.8
GLINT_MM = 0.012  # speck size [M: the photo's hard glints, ~1/4 fibre]
GLINT_SHARE = 0.12  # share of crests that glint
GLINT_CLUSTER_MM = (0.15, 0.3)  # glints cluster where the wet skin faces the light in patches [M]


def filtered_noise(rng, corr_x_mm, corr_y_mm):
    """Periodic Gaussian-filtered white noise over the tile, unit variance."""
    white = rng.standard_normal((SIZE, SIZE))
    kx = np.fft.fftfreq(SIZE, d=TILE_MM / SIZE)[None, :]
    ky = np.fft.fftfreq(SIZE, d=TILE_MM * ALONG_STRETCH / SIZE)[:, None]
    spectrum = np.exp(-2 * np.pi ** 2 * ((kx * corr_x_mm) ** 2 + (ky * corr_y_mm) ** 2))
    field = np.real(np.fft.ifft2(np.fft.fft2(white) * spectrum))
    return field / field.std()


def crinkle_noise(rng, along_mm, lean_deg):
    """Filtered noise CRINKLE_LENGTH times longer across the fibres than along, turned by lean_deg."""
    white = rng.standard_normal((SIZE, SIZE))
    kx = np.fft.fftfreq(SIZE, d=TILE_MM / SIZE)[None, :]
    ky = np.fft.fftfreq(SIZE, d=TILE_MM * ALONG_STRETCH / SIZE)[:, None]
    turn = np.radians(lean_deg)
    k_across = kx * np.cos(turn) + ky * np.sin(turn)
    k_along = ky * np.cos(turn) - kx * np.sin(turn)
    spectrum = np.exp(-2 * np.pi ** 2 * ((k_across * along_mm * CRINKLE_LENGTH) ** 2 + (k_along * along_mm) ** 2))
    field = np.real(np.fft.ifft2(np.fft.fft2(white) * spectrum))
    return field / field.std()


def periodic_gradient(field, step_mm, axis):
    return (np.roll(field, -1, axis) - np.roll(field, 1, axis)) / (2 * step_mm)


def to_slope_bytes(slope):
    scale = np.percentile(np.abs(slope), 99.5)
    return np.round(128 + 127 * np.clip(slope / scale, -1, 1)).astype(np.uint8)


def build():
    rng = np.random.default_rng(SEED)
    x = (np.arange(SIZE) + 0.5)[None, :] / SIZE  # tile units across
    step_x, step_y = TILE_MM / SIZE, TILE_MM * ALONG_STRETCH / SIZE

    # Fibres: a rounded crest per unit of phase, creased between; each crease (keyed by its index) shows in runs.
    phase = FIBRES * x + FIBRE_WARP * filtered_noise(rng, 0.15, 1.0)
    across = phase - np.floor(phase)
    crest = np.sin(np.pi * across)
    crease = np.mod(np.floor(phase) + (across > 0.5), FIBRES).astype(int)
    runs = np.stack([filtered_noise(rng, 0.02, CREASE_RUN_MM) for _ in range(FIBRES)])
    run = np.clip((np.take_along_axis(runs, crease[None], 0)[0] + CREASE_SHOWN) / 1.2, 0, 1)
    depth = run * run * (3 - 2 * run)
    fibre_height = (crest - 1) * depth
    fibre_slope = periodic_gradient(fibre_height, step_x, 1)
    occlusion = (1 - crest) ** 2 * depth

    # Crinkles: creases along the zero lines of elongated noise (ridged, 1 - |n|: V floors, round crests,
    # uneven spacing, lines that end and fork), each octave leaning two ways blended by region.
    wrinkle_height = np.zeros((SIZE, SIZE))
    crinkle_occlusion = np.zeros((SIZE, SIZE))
    for (along_mm, lean_deg), weight in zip(CRINKLE_OCTAVES, CRINKLE_WEIGHTS):
        share = np.clip(filtered_noise(rng, *CRINKLE_LEAN_REGION_MM) * 0.5 + 0.5, 0, 1)
        field = sum(np.sqrt(part) * crinkle_noise(rng, along_mm, lean)
                    for part, lean in ((share, lean_deg + CRINKLE_LEAN_SPREAD_DEG), (1 - share, lean_deg - CRINKLE_LEAN_SPREAD_DEG)))
        crease = np.exp(-np.abs(field) / CRINKLE_SHARPNESS)
        wrinkle_height -= weight * along_mm * crease
        crinkle_occlusion = np.maximum(crinkle_occlusion, crease ** 3)
    patches = np.clip(filtered_noise(rng, *CRINKLE_PATCH_MM) * 0.3 + 0.75, 0.3, 1)
    wrinkle_height *= patches
    wrinkle_slope = periodic_gradient(wrinkle_height, step_y, 0)
    wrinkle_height /= -wrinkle_height.min()
    occlusion = 1 - (1 - occlusion) * (1 - CRINKLE_OCCLUSION * crinkle_occlusion * patches)

    # Glints: small specks on fibre crests, off the wrinkles' creases, in clusters.
    specks = filtered_noise(rng, GLINT_MM, GLINT_MM / ALONG_STRETCH * 2)
    threshold = np.quantile(specks, 1 - GLINT_SHARE)
    clusters = np.clip(filtered_noise(rng, *GLINT_CLUSTER_MM) + 0.6, 0, 1)
    glint = np.clip((specks - threshold) * 4, 0, 1) * crest ** 4 * (1 + wrinkle_height) * clusters

    rgba = np.stack([
        to_slope_bytes(fibre_slope),
        to_slope_bytes(wrinkle_slope),
        np.round(255 * np.clip(occlusion, 0, 1)).astype(np.uint8),
        np.round(255 * np.clip(glint, 0, 1)).astype(np.uint8),
    ], axis=-1)
    return rgba


def main(out_dir):
    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    rgba = build()
    Image.fromarray(rgba, 'RGBA').save(out / 'muscle_detail.png', optimize=True)
    print(f'muscle_detail.png {SIZE}x{SIZE}: mean occlusion {rgba[..., 2].mean() / 255:.3f}, '
          f'glint cover {(rgba[..., 3] > 127).mean():.3f}')


if __name__ == '__main__':
    main(sys.argv[1])
