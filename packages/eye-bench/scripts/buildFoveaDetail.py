#!/usr/bin/env python3
"""buildFoveaDetail.py: the fovea's capillary net as centreline distance fields, for a sharp close-up.

In: OCTA-500 subject 10334's plexus flow shares (octa500/derived/oct-10334-flow.npy, buildRetinaOct.py:
superficial capillaries only, deep with the projection tails off, 9.87 um px) and its GT_FAZ outline,
placed on the pit the relief bake uses (retina_disc.json material.relief.pit).
Out: data/raw/eye/retina/fovea_detail.png, SIZE x SIZE RGBA8 linear over SPAN_MM square centred on the
pit, TEXEL_UM per texel, +x nasal (A-scan) and rows down = +B-scan, as the flow map. R, G = distance to
the nearest superficial / deep capillary centreline over DIST_RANGE_UM; B = the nearest superficial
line's flow share, 0..1 (its width); A = the local mean blood chord over MEAN_CHORD_RANGE_UM. The net is
[M] (the scan's capillaries, traced at 10 um); the centrelines' sub-pixel course and the ring closing the
FAZ on its [M] outline are [S]. The shader (retina.wesl foveaCapillaries) draws the lines from the
distances, so they stay sharp at any magnification.

python3 -I packages/eye-bench/scripts/buildFoveaDetail.py [--preview <dir>]
"""
import argparse
import json
from pathlib import Path

import numpy as np

REPO = Path(__file__).resolve().parents[3]
DERIVED = REPO / 'data/raw/eye/octa500/derived'
LABELS = REPO / 'data/raw/eye/octa500/extracted/Label'
RETINA = REPO / 'data/raw/eye/retina'
# retina.wesl FOVEA_DETAIL_SPAN_MM, FOVEA_DIST_RANGE_UM, CAPILLARY_RADIUS_UM and
# FOVEA_MEAN_CHORD_RANGE_UM mirror these (eyeFoveaDetail.parity.test.ts).
SPAN_MM = 2.8
DIST_RANGE_UM = 20.0
CAPILLARY_RADIUS_UM = (2.5, 4.5)
MEAN_CHORD_RANGE_UM = 8.0
# The mean blood chord round a point, which the shader takes off so the net keeps the map's mean
# tone: over a few capillary meshes (they are 30-80 um across here) [S].
MEAN_SIGMA_UM = 40.0
# Under a capillary's narrowest radius (2.5 um), so a line's edge always lies between two texels on
# one side of its centreline, where a bilinear distance is exact.
TEXEL_UM = 2.0
SIZE = round(SPAN_MM * 1000 / TEXEL_UM)
# The flow share is smoothed this much (texels) and cut here to trace the net [S, read off the
# previews: the cut keeps the faint capillaries joined without merging neighbours].
SMOOTH_TEXELS = 2.5
VESSEL_SHARE = 0.18
# Spurs shorter than this are noise in a 10 um trace, as are islands of skeleton shorter than ISLAND_UM.
SPUR_UM = 16.0
ISLAND_UM = 40.0
# The terminal ring sits just outside the outline, the capillary's own radius off it, on the label's
# polygon rounded over FAZ_ROUND_UM, and only where the scan's own capillaries leave it open [S].
FAZ_RING_OFFSET_UM = 3.0
FAZ_ROUND_UM = 24.0
RING_GAP_UM = 14.0


def neighbours(skel):
    from scipy import ndimage as ndi
    return ndi.convolve(skel.astype(np.uint8), np.ones((3, 3), np.uint8), mode='constant') - skel


def prune(skel, steps):
    """Spurs up to `steps` texels long off, the rest of the net kept whole: endpoints peeled `steps`
    times, then the survivors regrown along the original skeleton as far as they were peeled."""
    from scipy import ndimage as ndi
    peeled = skel.copy()
    for _ in range(steps):
        peeled &= ~(peeled & (neighbours(peeled) <= 1))
    grown = peeled
    for _ in range(steps):
        grown = ndi.binary_dilation(grown, np.ones((3, 3), bool)) & skel
    return grown


def drop_islands(skel, min_texels):
    from scipy import ndimage as ndi
    labels, n = ndi.label(skel, np.ones((3, 3), bool))
    sizes = ndi.sum(skel, labels, np.arange(1, n + 1))
    return skel & np.isin(labels, 1 + np.flatnonzero(sizes >= min_texels))


def resample(image, pit, px_mm, order):
    """`image` (flow frame, [y, x]) on the detail grid; NaN off the scan."""
    from scipy import ndimage as ndi
    mm = (np.arange(SIZE) + 0.5 - SIZE / 2) * TEXEL_UM / 1000
    fy, fx = np.meshgrid(pit[1] + mm / px_mm, pit[0] + mm / px_mm, indexing='ij')
    out = ndi.map_coordinates(image, [fy, fx], order=order, mode='nearest')
    off = (fx < 0) | (fy < 0) | (fx > image.shape[1] - 1) | (fy > image.shape[0] - 1)
    return np.where(off, np.nan, out)


def trace(share):
    """The centreline skeleton of one plexus, and its smoothed share."""
    from scipy import ndimage as ndi
    from skimage.morphology import skeletonize
    smooth = ndi.gaussian_filter(np.nan_to_num(share), SMOOTH_TEXELS)
    skel = skeletonize(smooth > VESSEL_SHARE)
    skel = prune(skel, round(SPUR_UM / TEXEL_UM))
    return drop_islands(skel, round(ISLAND_UM / TEXEL_UM)), smooth


def faz_ring(faz, skel):
    """The terminal ring: a one-texel loop FAZ_RING_OFFSET_UM outside the FAZ outline (on the detail
    grid), kept only where it runs farther than RING_GAP_UM from the traced capillaries `skel`."""
    from scipy import ndimage as ndi
    from skimage.morphology import skeletonize
    inside = ndi.gaussian_filter(np.nan_to_num(faz), FAZ_ROUND_UM / TEXEL_UM) > 0.5
    outside_um = ndi.distance_transform_edt(~inside) * TEXEL_UM
    ring = (outside_um > 0) & (np.abs(outside_um - FAZ_RING_OFFSET_UM) <= TEXEL_UM / 2)
    ring = skeletonize(ndi.binary_closing(ring, np.ones((3, 3), bool)))
    # The open stretches, then regrown along the ring to meet the capillaries they bridge.
    open_ring = ring & (ndi.distance_transform_edt(~skel) * TEXEL_UM > RING_GAP_UM)
    for _ in range(round(RING_GAP_UM / TEXEL_UM)):
        open_ring = ndi.binary_dilation(open_ring, np.ones((3, 3), bool)) & ring
    return open_ring


def encode(skel, smooth, off_scan):
    """Distance (byte over DIST_RANGE_UM) and the nearest centreline's share (byte), both [SIZE, SIZE]."""
    from scipy import ndimage as ndi
    dist, (iy, ix) = ndi.distance_transform_edt(~skel, return_indices=True)
    on_line = smooth[iy, ix]
    strength = np.clip((on_line - VESSEL_SHARE) / (np.percentile(smooth[skel], 95) - VESSEL_SHARE), 0, 1)
    um = np.where(off_scan, DIST_RANGE_UM, dist * TEXEL_UM)
    to_byte = lambda v: np.round(np.clip(v, 0, 1) * 255).astype(np.uint8)
    return to_byte(um / DIST_RANGE_UM), to_byte(strength)


def chords(channels):
    """Each plexus's blood chord (um) through its tubes, as the shader draws them with no footprint."""
    out = []
    for (distance, share), deep in zip(channels, (False, True)):
        radius = np.mean(CAPILLARY_RADIUS_UM) if deep else np.interp(share / 255, (0, 1), CAPILLARY_RADIUS_UM)
        um = distance / 255 * DIST_RANGE_UM
        out.append(2 * np.sqrt(np.maximum(radius ** 2 - um ** 2, 0)))
    return out


def mean_chord(channels):
    """Both plexuses' chord summed and averaged over MEAN_SIGMA_UM, as a byte over MEAN_CHORD_RANGE_UM."""
    from scipy import ndimage as ndi
    mean = ndi.gaussian_filter(sum(chords(channels)), MEAN_SIGMA_UM / TEXEL_UM, mode='constant')
    if mean.max() > MEAN_CHORD_RANGE_UM:
        raise SystemExit(f'mean chord {mean.max():.2f} um over its {MEAN_CHORD_RANGE_UM} um range')
    return np.round(mean / MEAN_CHORD_RANGE_UM * 255).astype(np.uint8)


def build(preview):
    from PIL import Image
    flow = np.load(DERIVED / 'oct-10334-flow.npy').astype(np.float64)
    derived = json.loads((DERIVED / 'oct-10334.json').read_text())
    pit = json.loads((RETINA / 'retina_disc.json').read_text())['material']['relief']['pit']
    if pit['subject'] != derived['subject']:
        raise SystemExit(f"relief pit is subject {pit['subject']}, the flow is {derived['subject']}")
    crop = derived['crop']
    pit_px = (pit['pitCentrePx'][0] - crop, pit['pitCentrePx'][1] - crop)
    px_mm = 3.0 / 304
    # En-face labels are transposed against the volume (octa500/NOTES.md).
    faz_img = np.asarray(Image.open(LABELS / f"GT_FAZ/{derived['subject']}.bmp").convert('L')).T > 127
    faz = resample(faz_img[crop:-crop, crop:-crop].astype(np.float64), pit_px, px_mm, 1)
    shares = [resample(flow[k], pit_px, px_mm, 3) for k in range(2)]
    traced = [trace(share) for share in shares]
    skels = [skel for skel, _ in traced]
    # Seen from the vitreous the two plexuses overlap, so the ring bridges gaps in both.
    skels[0] = skels[0] | faz_ring(faz, skels[0] | skels[1])
    channels = [encode(skels[k], traced[k][1], np.isnan(shares[k])) for k in range(2)]
    rgba = np.dstack([channels[0][0], channels[1][0], channels[0][1], mean_chord(channels)])
    RETINA.mkdir(parents=True, exist_ok=True)
    Image.fromarray(rgba, 'RGBA').save(RETINA / 'fovea_detail.png', optimize=True)
    print(f'fovea_detail.png {SIZE}x{SIZE}, {TEXEL_UM} um/texel; centreline texels: '
          f'superficial {skels[0].sum()}, deep {skels[1].sum()}')
    if preview:
        write_previews(Path(preview), channels)


def write_previews(out, channels):
    """What the shader draws up close, roughly: the tubes' blood in green, dark on light."""
    from PIL import Image
    out.mkdir(parents=True, exist_ok=True)
    image = np.round(255 * np.exp(-2 * 25e-3 * sum(chords(channels)))).astype(np.uint8)
    Image.fromarray(image).save(out / 'fovea-detail-full.png')
    c, h = SIZE // 2, 250
    Image.fromarray(image[c - h:c + h, c - h:c + h]).resize((1000, 1000), Image.NEAREST).save(out / 'fovea-detail-1mm.png')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--preview')
    build(parser.parse_args().preview)
