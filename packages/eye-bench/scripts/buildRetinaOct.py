#!/usr/bin/env python3
"""buildRetinaOct.py: the retina's OCT scan around the fovea, flattened and denoised, for build-eye.

In: OCTA-500 subject 10334 (data/raw/eye/octa500/extracted, layout in NOTES.md there): 304 B-scans
of 304 A-scans x 640 rows, its OCTA flow volume, six GT_Layers boundaries and GT_FAZ / GT_LargeVessel.
Out, in data/raw/eye/octa500/derived/: oct-<id>-flat.npy (f32 [depth, B-scan, A-scan], 160 x 300 x 300,
codes 0..255, flattened to the smoothed BM), oct-<id>-layers.npy (f32 [6, 304, 304] fractional rows:
the six boundaries smoothed, the last, BM, also the flattening reference), oct-<id>-flow.npy (f32 [2,
300, 300], the superficial and deep plexus flow, 0..1, on the volume's grid), oct-<id>.json (geometry).
tools/eye/bakeRetinaOct.ts encodes and ships them. Python because the denoise needs scipy and
scikit-image (non-local means): python3 -I <this> [--selftest]
"""
import argparse
import json
from pathlib import Path

import numpy as np

REPO = Path(__file__).resolve().parents[3]
OCTA = REPO / 'data/raw/eye/octa500/extracted'
OUT = REPO / 'data/raw/eye/octa500/derived'
SUBJECT = 10334
# Flat row of Bruch's membrane, and rows kept: 120 leaves 12 of vitreous above this eye's thickest
# retina (108 rows), 40 below BM reach into the choroid. CROP px per lateral edge makes 304 -> 300,
# a whole number of 4x4 (BC4) and 6x6 (ASTC) blocks.
BM_FLAT_ROW, DEPTH, CROP = 120, 160, 2
VITREOUS_CODE = 68  # the scan's background level (NOTES.md), fills rows outside the scan
# 30 um: takes most of the labels' 3.125 um row steps off (1 px left terraces in a shaded relief);
# the pit's curvature is gentle at that scale, so the boundaries stay on their edges.
BOUNDARY_SMOOTH_PX = 3.0
# The two capillary plexuses, as slabs between boundaries (indices into the six): superficial ILM to
# IPL|INL, deep IPL|INL to OPL (the usual SCP / DCP split). Below OPL the flow is projection only.
SLABS = ((0, 1), (1, 2))
# Flow share 0 = the FAZ's median (avascular: the noise floor), 1 = this percentile off the FAZ [M].
FLOW_TOP_PERCENTILE = 99.5
# Projection tails: the superficial map's excess over its median in this window (250 um, wider than
# the largest vessel here) is what casts them; subtracted from the deep map, scaled so the deep map's
# mean on GT_LargeVessel equals its mean off it (cheap slab subtraction) [M].
TAIL_BACKGROUND_PX = 25
# The large vessels (GT_LargeVessel, grown this many px) leave the superficial map: the retina map
# under the patch already draws its photo's own, and the scan's would stop at the disc's edge [M].
LARGE_VESSEL_GROW_PX = 1


def sample_rows(vol, rows, fill):
    """vol [B, row, A] read at fractional rows [B, n, A], linear in depth, fill outside."""
    r0 = np.floor(rows).astype(np.int64)
    f = rows - r0
    n = vol.shape[1]
    at = lambda r: np.take_along_axis(vol, np.clip(r, 0, n - 1), 1).astype(np.float64)
    v = (1 - f) * at(r0) + f * at(r0 + 1)
    return np.where((rows >= 0) & (rows <= n - 1), v, fill)


def flatten(vol, bm, fill):
    """vol [B-scan, row, A-scan] -> [B-scan, DEPTH, A-scan], each column shifted so bm sits at
    BM_FLAT_ROW. bm is fractional (smoothed): an integer label's staircase, flattened and then
    denoised sideways, comes back as 1-row seams in every layer once un-flattened."""
    return sample_rows(vol, bm[:, None, :] - BM_FLAT_ROW + np.arange(DEPTH)[None, :, None], fill)


def unflatten(flat, bm, n_rows, fill):
    """The inverse: flat row = scan row - bm + BM_FLAT_ROW (the sidecar's formula)."""
    return sample_rows(flat, np.arange(n_rows)[None, :, None] - bm[:, None, :] + BM_FLAT_ROW, fill)


def registered_average(vol, n):
    """Mean of each B-scan with its n-1 neighbours, each shifted in depth (+-3 rows, per A-scan, a
    smoothed best match) onto it first, so eye motion between B-scans does not blur the layers."""
    from scipy import ndimage as ndi
    smooth = ndi.uniform_filter1d(ndi.gaussian_filter1d(vol, 1.0, axis=1), 15, axis=2)
    shifts = np.arange(-3, 4)
    acc = np.zeros_like(vol)
    for k in range(-(n // 2), n // 2 + 1):
        idx = np.clip(np.arange(vol.shape[0]) + k, 0, vol.shape[0] - 1)
        errs = np.stack([ndi.uniform_filter1d(((np.roll(smooth[idx], s, 1) - smooth) ** 2)[:, 6:-6].mean(1), 9, axis=1)
                         for s in shifts])
        best = shifts[errs.argmin(0)]
        rows = (np.arange(vol.shape[1])[None, :, None] - best[:, None, :]) % vol.shape[1]
        acc += np.take_along_axis(vol[idx], rows, 1)
    return acc / n


def denoise(flat):
    """Recipe f2 (owner's pick of seven, 2026-11-28): registered 5-B-scan mean, a lateral Gaussian
    sigma 1.5 px along the A-scans, then 2D non-local means h 0.03 per B-scan."""
    from scipy import ndimage as ndi
    from skimage.restoration import denoise_nl_means
    v = ndi.gaussian_filter(registered_average(flat.astype(np.float32), 5), sigma=(0, 0, 1.5))
    return np.stack([denoise_nl_means(b / 255.0, patch_size=5, patch_distance=6, h=0.03, sigma=0, fast_mode=True) * 255
                     for b in v]).astype(np.float32)


def smooth_boundaries(layer):
    """[6, B, A] rows -> lightly smoothed, still ordered ILM above BM (never crossing)."""
    from scipy import ndimage as ndi
    s = np.stack([ndi.gaussian_filter(b, BOUNDARY_SMOOTH_PX) for b in layer.astype(np.float64)])
    return np.maximum.accumulate(s, axis=0)


def slab_mean(vol, top, bottom):
    """vol [B, row, A] averaged over rows [top, bottom) per column, rows fractional ([B, A]): each row
    weighs its overlap with the slab, so a smoothed boundary does not step the map at whole rows."""
    d = np.arange(vol.shape[1], dtype=np.float64)[None, :, None]
    w = np.clip(np.minimum(d + 1, bottom[:, None, :]) - np.maximum(d, top[:, None, :]), 0, 1)
    return (vol * w).sum(1) / np.maximum(w.sum(1), 1e-6)


def flow_maps(octa, boundaries, faz, large):
    """The superficial and deep plexus as shares of flow, [2, B, A], the deep one with the superficial
    vessels' projection tails taken off (TAIL_BACKGROUND_PX), the superficial one without its large
    vessels (LARGE_VESSEL_GROW_PX); returns the maps and the tail scale."""
    from scipy import ndimage as ndi
    sup, deep = (slab_mean(octa, boundaries[a], boundaries[b]) for a, b in SLABS)
    excess = np.maximum(sup - ndi.median_filter(sup, TAIL_BACKGROUND_PX), 0)
    off = ~large & ~faz
    tail = (deep[large].mean() - deep[off].mean()) / (excess[large].mean() - excess[off].mean())
    deep = deep - tail * excess
    shares = [np.clip((m - np.median(m[faz])) / (np.percentile(m[~faz], FLOW_TOP_PERCENTILE) - np.median(m[faz])), 0, 1)
              for m in (sup, deep)]
    shares[0] = np.where(ndi.binary_dilation(large, iterations=LARGE_VESSEL_GROW_PX), 0, shares[0])
    return np.stack(shares), tail


def build():
    import scipy.io
    from PIL import Image
    read = lambda kind: np.stack([np.asarray(Image.open(OCTA / f'vol/OCTA_3mm/{kind}/{SUBJECT}/{n}.bmp').convert('L'))
                                  for n in range(1, 305)])
    # En-face labels are transposed against the volume (NOTES.md): .T gives [B-scan, A-scan].
    label = lambda kind: np.asarray(Image.open(OCTA / f'Label/{kind}/{SUBJECT}.bmp').convert('L')).T > 127
    vol = read('OCT')
    layer = scipy.io.loadmat(OCTA / f'Label/GT_Layers/{SUBJECT}.mat')['Layer'].astype(np.int64)
    if vol.shape != (304, 640, 304) or layer.shape != (6, 304, 304):
        raise SystemExit(f'unexpected shapes: volume {vol.shape}, layers {layer.shape}')
    boundaries = smooth_boundaries(layer)
    bm = boundaries[5]
    thickest = int(np.ceil((bm - boundaries[0]).max()))
    if thickest >= BM_FLAT_ROW:
        raise SystemExit(f'retina {thickest} rows thick does not fit under flat row {BM_FLAT_ROW}')
    c = slice(CROP, 304 - CROP)
    flat = flatten(vol, bm, VITREOUS_CODE)[c, :, c]
    den = denoise(flat)
    flow, tail = flow_maps(read('OCTA').astype(np.float64), boundaries, label('GT_FAZ'), label('GT_LargeVessel'))
    OUT.mkdir(parents=True, exist_ok=True)
    np.save(OUT / f'oct-{SUBJECT}-flat.npy', np.ascontiguousarray(den.transpose(1, 0, 2)))
    np.save(OUT / f'oct-{SUBJECT}-layers.npy', boundaries.astype(np.float32))
    np.save(OUT / f'oct-{SUBJECT}-flow.npy', np.ascontiguousarray(flow[:, c, c].astype(np.float32)))
    meta = dict(subject=SUBJECT, bscans=304, ascans=304, scanRows=640, bmFlatRow=BM_FLAT_ROW, depth=DEPTH,
                crop=CROP, vitreousCode=VITREOUS_CODE, thickestRows=thickest, boundarySmoothPx=BOUNDARY_SMOOTH_PX,
                denoise='f2: registered 5-B-scan mean (+-3 rows), lateral Gaussian sigma 1.5 px, non-local means h 0.03 (patch 5, distance 6)',
                flowSlabs=[list(s) for s in SLABS],
                flow=f'OCTA mean over each slab (rows weighed by their overlap with it); share 0 = the FAZ median, '
                     f'1 = the {FLOW_TOP_PERCENTILE}th percentile off the FAZ',
                flowTails=f'deep minus {tail:.3f} x the superficial map\'s excess over its {TAIL_BACKGROUND_PX} px median '
                          '(slab subtraction, scaled so the deep mean on GT_LargeVessel equals the mean off it); '
                          f'superficial zero on GT_LargeVessel grown {LARGE_VESSEL_GROW_PX} px (capillaries only)')
    (OUT / f'oct-{SUBJECT}.json').write_text(json.dumps(meta, indent=2) + '\n')
    print(f'buildRetinaOct: wrote {OUT} (flat {den.shape[::-1]}, codes {den.min():.1f}..{den.max():.1f}, thickest {thickest} rows)')


def selftest():
    """A bowed synthetic retina at fractional BM depths flattens to level layers, and unflatten puts
    every row of the flattened band back, so the sidecar's formula lands the layers where they were."""
    rng = np.random.default_rng(1)
    nb, nr, na = 12, 300, 10
    bm = 200 + (np.arange(nb)[:, None] - 6) ** 2 / 2.3 + rng.uniform(-3, 3, (nb, na))
    vol = np.arange(nr)[None, :, None] - bm[:, None, :] + 500  # value = depth below BM + 500, linear
    flat = flatten(vol, bm, -1)
    assert np.allclose(flat[:, BM_FLAT_ROW], 500), 'BM is not on its flat row'
    level = np.arange(DEPTH)[None, :, None] - BM_FLAT_ROW + 500
    assert np.allclose(flat, np.broadcast_to(level, flat.shape)), 'layers not level'
    back = unflatten(flat, bm, nr, -1)
    held = back >= 0
    assert np.allclose(back[held], vol[held]), 'unflatten moved rows'
    assert np.all(np.abs(held.sum(1) - DEPTH) <= 1), 'a column lost rows'
    rows = np.broadcast_to(np.arange(nr, dtype=np.float64)[None, :, None] + 0.5, (nb, nr, na))  # row centres
    top, bottom = np.full((nb, na), 10.25), np.full((nb, na), 20.75)
    assert np.allclose(slab_mean(rows, top, bottom), 15.5), 'slab mean is not the slab\'s centre'
    print('buildRetinaOct selftest: ok')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument('--selftest', action='store_true')
    selftest() if parser.parse_args().selftest else build()
