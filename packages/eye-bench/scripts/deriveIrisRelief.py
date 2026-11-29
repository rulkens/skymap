#!/usr/bin/env python3
"""deriveIrisRelief.py: the iris map for the eye bench, its relief derived from the photo's strip.

In: data/raw/eye/iris/polar_filled.png (column = angle, row = true radius 2.00 to 5.62 mm).
Out: polar_relief.png beside it: RGB the photo de-lit, alpha = height over the front profile
(encoding below; eye/iris.wesl decodes it). Height is the photo's own log luminance less its
0.25 mm blur, evened out, crypts sunk deeper than cords stand proud, the collarette raised; so
height and the photo's shading are one signal, and the RGB is divided by exactly the shading
the shader gives that height under the photo's light (`photo_shading`), so as not to count it twice.
numpy + Pillow only, deterministic, about 45 s; then `npm run build-eye` publishes it:
python3 -I packages/eye-bench/scripts/deriveIrisRelief.py
"""
import argparse
from pathlib import Path

import numpy as np
from PIL import Image

REPO = Path(__file__).resolve().parents[3]
INNER_MM, OUTER_MM = 2.00, 5.62
# Encoding: height = (alpha * 255 - ALPHA_ZERO) / 255 * ALPHA_RANGE_MM, clipped; mirrored in
# eye/corneaFragment.wesl (parity test). One step is 1.3 um, and a dither of half a step turns
# the 8-bit terraces into noise the shading normal does not band on.
ALPHA_RANGE_MM = 0.34
ALPHA_ZERO = 128
NOISE_SIGMA_MM = 0.012
PIGMENT_SIGMA_MM = 0.25
CONTRAST_SIGMA_MM = 0.4
CRYPT_DEPTH_MM = 0.14
CORD_HEIGHT_MM = 0.05
# The collarette: searched for between these radii, raised by a ring this high and wide.
COLLARETTE_SEARCH_MM = (2.45, 3.6)
COLLARETTE_HEIGHT_MM = 0.09
COLLARETTE_HALF_WIDTH_MM = 0.18
# The relief fades out over the pupil margin (the shader's own rounded rim) and the blurred root.
MARGIN_FADE_MM = (2.05, 2.25)
ROOT_FADE_MM = (5.0, 5.5)
# The photographer's light, from its catchlight on the 7.8 mm cornea (Iris_16032014.jpg): centroid
# 3.64 mm from the limbus centre (HVID 11.8 mm), 2.48 mm wide. The pupil's reflection of the room is
# under 3 % of it in irradiance, so the photo is lit by this source alone.
PHOTO_LIGHT_OFF_AXIS_DEG = 55.6
PHOTO_LIGHT_HALF_ANGLE_DEG = 18.2
# Mirrored from the shader (parity test): what it adds back is what is divided out.
AQUEOUS_INDEX = 1.336
IRIS_RELIEF_SHADING = 0.3
IRIS_RELIEF_MAX_SLOPE = 1.5
IRIS_SHADOW_TAPS = 3
IRIS_PARALLAX_MIN_DEPTH_RATE = 0.4
DISC_BAND_RATIO = 0.625
# The light's azimuth round each texel, and point reads standing in for one filtered shadow tap.
PHOTO_AZIMUTHS = 16
TAP_SUBSAMPLES = 4


def blur(field, sigma_row_px, sigma_col_px):
    """Gaussian blur: periodic along columns (the angle wraps), sigma per row; mirrored rows."""
    rows, cols = field.shape
    freq = np.fft.rfftfreq(cols)
    sigma_col = np.broadcast_to(np.asarray(sigma_col_px, float).reshape(-1, 1), (rows, 1))
    spectrum = np.fft.rfft(field, axis=1) * np.exp(-2 * (np.pi * freq[None, :] * sigma_col) ** 2)
    across = np.fft.irfft(spectrum, n=cols, axis=1)
    padded = np.concatenate([across[::-1], across, across[::-1]], axis=0)
    freq_r = np.fft.rfftfreq(3 * rows)
    down = np.fft.irfft(
        np.fft.rfft(padded, axis=0) * np.exp(-2 * (np.pi * freq_r[:, None] * sigma_row_px) ** 2)[:, :1],
        n=3 * rows,
        axis=0,
    )
    return down[rows : 2 * rows]


def smoothstep(edge0, edge1, x):
    t = np.clip((x - edge0) / (edge1 - edge0), 0, 1)
    return t * t * (3 - 2 * t)


def sample(field, row, col):
    """Bilinear read at fractional (row, col): columns wrap round the circle, rows clamp."""
    rows, cols = field.shape
    row = np.clip(row, 0, rows - 1)
    r0 = np.minimum(np.floor(row).astype(np.int32), rows - 2)
    c0 = np.floor(col).astype(np.int32)
    fr, fc = row - r0, col - c0
    c0 %= cols
    c1 = (c0 + 1) % cols
    top = field[r0, c0] * (1 - fc) + field[r0, c1] * fc
    bottom = field[r0 + 1, c0] * (1 - fc) + field[r0 + 1, c1] * fc
    return top * (1 - fr) + bottom * fr


def photo_shading(relief, row_mm, col_mm):
    """What the shader's relief does to the photographer's light (key share, relief over flat), averaged
    over the light's azimuth: its tilt of the normal (turned out through a flat cornea) and its
    self-shadow march (iris.wesl `irisRadiance`, `reliefVisibility`; the smooth profile left out).
    Only the azimuth mean: the photo's crypts show no light-fixed asymmetry to take out with it."""
    rows, cols = relief.shape
    slope_r = np.gradient(relief, row_mm, axis=0)
    slope_t = (np.roll(relief, -1, axis=1) - np.roll(relief, 1, axis=1)) / (2 * col_mm[:, None])
    length = np.hypot(slope_r, slope_t)
    clamp = np.minimum(1.0, IRIS_RELIEF_MAX_SLOPE / np.maximum(length, 1e-6))
    n = np.stack([-IRIS_RELIEF_SHADING * slope_r * clamp, -IRIS_RELIEF_SHADING * slope_t * clamp, np.ones_like(relief)])
    n /= np.linalg.norm(n, axis=0)
    root = np.sqrt(np.maximum(1 - AQUEOUS_INDEX**2 * (1 - n[2] ** 2), 0))
    out = np.stack([AQUEOUS_INDEX * n[0], AQUEOUS_INDEX * n[1], root])
    out /= np.linalg.norm(out, axis=0)

    off = np.radians(PHOTO_LIGHT_OFF_AXIS_DEG)
    cos_radius = np.cos(np.radians(PHOTO_LIGHT_HALF_ANGLE_DEG))
    inside = np.arcsin(np.sin(off) / AQUEOUS_INDEX)
    rise = 1 / np.tan(inside)
    disc = np.radians(PHOTO_LIGHT_HALF_ANGLE_DEG) * np.cos(off) / (AQUEOUS_INDEX * np.cos(inside))
    elevation = np.arctan(rise)

    def shape(along):
        return 1 / (1 + cos_radius) + along + DISC_BAND_RATIO * cos_radius * (1.5 * along * along - 0.5)

    top = (255 - ALPHA_ZERO) * ALPHA_RANGE_MM / 255
    tap_mm = np.maximum(top - relief, 1e-6) / max(rise, IRIS_PARALLAX_MIN_DEPTH_RATE) / IRIS_SHADOW_TAPS
    row_idx = np.arange(rows, dtype=np.float32)[:, None] + np.zeros((1, cols), np.float32)
    col_idx = np.arange(cols, dtype=np.float32)[None, :] + np.zeros((rows, 1), np.float32)
    unshadowed = smoothstep(-disc, disc, elevation)
    total = np.zeros_like(relief)
    for phi in (np.arange(PHOTO_AZIMUTHS) + 0.5) / PHOTO_AZIMUTHS * 2 * np.pi:
        light = np.array([np.sin(off) * np.cos(phi), np.sin(off) * np.sin(phi), np.cos(off)])
        tilt = np.maximum(shape(np.tensordot(light, out, axes=1)), 0) / shape(np.cos(off))
        horizon = np.zeros_like(relief)
        for tap in range(IRIS_SHADOW_TAPS):
            # One filtered tap is the mean relief over its stretch of the march.
            mean = np.zeros_like(relief)
            for sub in range(TAP_SUBSAMPLES):
                along_mm = tap_mm * (tap + (sub + 0.5) / TAP_SUBSAMPLES)
                mean += sample(relief, row_idx + np.cos(phi) * along_mm / row_mm,
                               col_idx + np.sin(phi) * along_mm / col_mm[:, None])
            horizon = np.maximum(horizon, (mean / TAP_SUBSAMPLES - relief) / (tap_mm * (tap + 0.5)))
        visible = smoothstep(-disc, disc, elevation - np.arctan(horizon)) / unshadowed
        total += tilt * visible
    return total / PHOTO_AZIMUTHS


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    parser.add_argument('--src', default=REPO / 'data/raw/eye/iris/polar_filled.png', type=Path)
    parser.add_argument('--out', default=REPO / 'data/raw/eye/iris/polar_relief.png', type=Path)
    args = parser.parse_args()

    rgb = np.asarray(Image.open(args.src).convert('RGB'))
    rows, cols = rgb.shape[:2]
    srgb = rgb.astype(np.float64) / 255
    linear = np.where(srgb <= 0.04045, srgb / 12.92, ((srgb + 0.055) / 1.055) ** 2.4)
    luminance = linear @ np.array([0.2126, 0.7152, 0.0722])
    radius = INNER_MM + (np.arange(rows) + 0.5) / rows * (OUTER_MM - INNER_MM)
    row_mm = (OUTER_MM - INNER_MM) / rows
    col_mm = 2 * np.pi * radius / cols  # a column's width grows with radius

    def blur_mm(field, sigma_mm):
        return blur(field, sigma_mm / row_mm, sigma_mm / col_mm)

    log_lum = blur_mm(np.log(luminance + 0.004), NOISE_SIGMA_MM)
    structure = log_lum - blur_mm(log_lum, PIGMENT_SIGMA_MM)
    structure /= np.sqrt(blur_mm(structure**2, CONTRAST_SIGMA_MM)) + 0.05
    shaped = np.tanh(0.6 * structure)
    height = np.where(shaped < 0, CRYPT_DEPTH_MM, CORD_HEIGHT_MM) * shaped

    # Collarette: per column, the brightest ring of the pigment-scale field in the search band
    # (the pupillary zone's ruff of cords), smoothed round the circle so it zigzags, not jitters.
    band = (radius > COLLARETTE_SEARCH_MM[0]) & (radius < COLLARETTE_SEARCH_MM[1])
    coarse = blur(log_lum, 0.12 / row_mm, 0.3 / col_mm)
    ring_row = np.argmax(coarse[band], axis=0) + np.argmax(band)
    ring_mm = radius[ring_row]
    ring_mm = blur(ring_mm[None, :], 0.0, 0.5 / (2 * np.pi * 3.0 / cols))[0]
    offset = (radius[:, None] - ring_mm[None, :]) / COLLARETTE_HALF_WIDTH_MM
    height += COLLARETTE_HEIGHT_MM * np.exp(-offset * offset)

    # Zero mean round every ring: the measured profile stays the iris's average surface.
    height -= height.mean(axis=1, keepdims=True)
    fade = smoothstep(*MARGIN_FADE_MM, radius) * (1 - smoothstep(*ROOT_FADE_MM, radius))
    height *= fade[:, None]
    dither = np.random.default_rng(1).uniform(-0.5, 0.5, height.shape)
    alpha = np.clip(np.round(ALPHA_ZERO + height / ALPHA_RANGE_MM * 255 + dither), 0, 255)

    # De-light: the photo over the shading the shader gives its relief under the photo's light, read
    # off the alpha as the shader reads it, so lit like the photo the bench gives the photo back.
    # Neutral, as the shader's light is: a per-channel divide would leave a tint it never restores.
    shading = photo_shading((alpha - ALPHA_ZERO) * (ALPHA_RANGE_MM / 255), row_mm, col_mm)
    albedo = np.clip(linear / shading[..., None], 0, 1)
    delit = np.where(albedo <= 0.0031308, albedo * 12.92, 1.055 * albedo ** (1 / 2.4) - 0.055)

    rgba = np.dstack([np.round(delit * 255).astype(np.uint8), alpha.astype(np.uint8)])
    Image.fromarray(rgba, 'RGBA').save(args.out, optimize=False, compress_level=6)
    print(
        f'{args.out}: relief {1000 * height.min():.0f} to {1000 * height.max():.0f} um, '
        f'p5-p95 {1000 * np.percentile(height, 5):.0f} to {1000 * np.percentile(height, 95):.0f} um, '
        f'collarette {ring_mm.min():.2f} to {ring_mm.max():.2f} mm, '
        f'photo shading {shading.min():.2f} to {shading.max():.2f} (mean {shading.mean():.3f})'
    )


if __name__ == '__main__':
    main()
