#!/usr/bin/env python3
"""Stage `denseBodies`: the small dark round bodies in the ganglion cell's cytoplasm (lysosomes and
lipofuscin granules are the likely ones; the EM alone does not say which). At 40 nm, away from the
membrane, the nucleus and the mitochondria: the voxels darkest against their surroundings (relative to the cell's own cytoplasm grey), in pieces
0.3-0.8 µm across that are compact and filled.
-> denseBodies/denseBodies.ply (µm, volume frame; wound as marching cubes leaves it, which the bake's
   cleanup turns outward)
  python3 -I stages/deriveDenseBodies.py candidates/<name>.json"""
import sys
from pathlib import Path

import numpy as np
from scipy import ndimage as ndi
from skimage.measure import marching_cubes

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from lib.candidate import run_of, stage_args  # noqa: E402
from lib.hfseg1 import VOXEL_20_UM, VOXEL_40_UM  # noqa: E402
from lib.meshIo import write_ply  # noqa: E402
from lib.nucleusMask import VOXEL_80_UM  # noqa: E402
from stages.deriveMitochondria import LABELS20_CELL  # noqa: E402
from stages.deriveNucleus import MASK80  # noqa: E402
from stages.fetchEm import STACK20  # noqa: E402

DENSE_BODIES = 'denseBodies/denseBodies.ply'
# Darkness against the local mean (a ~0.5 µm blur, BACKGROUND_SIGMA voxels), cut at a share of the
# cell's own cytoplasm median grey, since the EM's brightness differs from cell to cell: the share is
# the bench's first extraction's cut (its darkest 0.5 %, 102.67 grey levels under a 161.46 median).
DARK_SHARE_OF_MEDIAN = 0.635862
BACKGROUND_SIGMA = (12, 12, 9)
# Keep clear of the membrane's dark line (voxels of erosion) and of the nucleus and mitochondria.
MEMBRANE_CLEARANCE, ORGANELLE_CLEARANCE = 6, 3
# A body is 0.3-0.8 µm across (as a ball of its volume), its box no flatter than 0.45 and at least
# 30 % filled: lysosome-sized, not a stretch of dark membrane.
DIAMETER_UM, MIN_COMPACTNESS, MIN_FILL = (0.3, 0.8), 0.45, 0.3
# A mitochondrion's 2x2 block counts as mitochondrion from this share of its voxels.
MITO_SHARE = 0.3


def halved(a):
    nx, ny, nz = a.shape
    return a.reshape(nx // 2, 2, ny // 2, 2, nz).mean((1, 3))


def nucleus_on_grid(shape, origin_um, mask80, origin40):
    """The 80 nm nucleus mask looked up at each 40 nm voxel centre."""
    centres = origin_um + (np.indices(shape).reshape(3, -1).T + 0.5) * VOXEL_40_UM
    j = np.floor((centres - origin40 * VOXEL_40_UM) / VOXEL_80_UM).astype(int)
    ok = (j >= 0).all(1) & (j < np.array(mask80.shape)).all(1)
    out = np.zeros(len(j), bool)
    out[ok] = mask80[tuple(j[ok].T)]
    return out.reshape(shape)


def derive_dense_bodies(run):
    stack = np.load(run.cache / STACK20)
    origin_um = stack['origin20'] * VOXEL_20_UM
    em = halved(stack['em'].astype(np.float32))
    cell = halved(stack['cell']) > 0.5
    mito = halved(np.load(run.cache / LABELS20_CELL)['labels'] > 0) > MITO_SHARE
    filled = ndi.binary_fill_holes(ndi.binary_closing(cell, iterations=3))
    mask = np.load(run.cache / MASK80)
    nucleus = nucleus_on_grid(filled.shape, origin_um, mask['nucleus'], mask['origin40'])
    smooth = ndi.gaussian_filter(em, (1, 1, 0.7))
    near = ndi.binary_dilation(nucleus, iterations=ORGANELLE_CLEARANCE) | ndi.binary_dilation(mito, iterations=ORGANELLE_CLEARANCE)
    region = ndi.binary_erosion(filled, iterations=MEMBRANE_CLEARANCE) & ~near
    median = float(np.median(smooth[region]))
    background = ndi.gaussian_filter(np.where(region, smooth, median), BACKGROUND_SIGMA)
    dark = background - smooth
    threshold = DARK_SHARE_OF_MEDIAN * median
    candidates = ndi.binary_opening((dark > threshold) & region, iterations=1)
    pieces, count = ndi.label(candidates)
    sizes = ndi.sum(candidates, pieces, range(1, count + 1))
    boxes = ndi.find_objects(pieces)
    voxel = VOXEL_40_UM.prod()
    keep, diameters = [], []
    for k in range(count):
        diameter = (6 * sizes[k] * voxel / np.pi) ** (1 / 3)
        extent = np.array([s.stop - s.start for s in boxes[k]]) * VOXEL_40_UM
        if (DIAMETER_UM[0] <= diameter <= DIAMETER_UM[1] and extent.min() / extent.max() > MIN_COMPACTNESS
                and sizes[k] * voxel / np.prod(extent) > MIN_FILL):
            keep.append(k + 1)
            diameters.append(diameter)
    vertices, faces, total = [], [], 0
    for k in keep:
        pad = tuple(slice(max(s.start - 3, 0), s.stop + 3) for s in boxes[k - 1])
        field = ndi.gaussian_filter(np.pad(pieces[pad] == k, 1).astype(np.float32), (1, 1, 0.8))
        if field.max() < 0.5:
            continue
        v, f, _, _ = marching_cubes(field, 0.5, spacing=tuple(VOXEL_40_UM))
        vertices.append(v + np.array([p.start - 1 for p in pad]) * VOXEL_40_UM + origin_um)
        faces.append(f + total)
        total += len(v)
    if not vertices:
        raise SystemExit('no dense bodies found')
    vertices, faces = np.concatenate(vertices), np.concatenate(faces)
    write_ply(run.path(DENSE_BODIES), vertices, faces)
    run.finish('denseBodies', dict(
        cytoplasmMedianGrey=round(median, 2), darknessThreshold=round(float(threshold), 2), components=int(count), kept=len(keep),
        diameterUmMinMedianMax=np.round([min(diameters), np.median(diameters), max(diameters)], 2).tolist(),
        volumeUm3=round(float(np.isin(pieces, keep).sum() * voxel), 2), vertices=int(len(vertices)), faces=int(len(faces))))


if __name__ == '__main__':
    derive_dense_bodies(run_of(stage_args(__doc__.splitlines()[0]).parse_args()))
