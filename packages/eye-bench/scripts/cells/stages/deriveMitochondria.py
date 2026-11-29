#!/usr/bin/env python3
"""Stage `mitochondria`: MitoNet's mitochondria that belong to the ganglion cell, whole, as one mesh.
A mitochondrion belongs to the cell when at least half of it lies in the cell's mask grown by 100 nm
(those hugging the membrane count). The segmentation leaves holes in the mask where a mitochondrion's
matrix is, so each kept one is then restored in full, clipped only to the mask with every section's
holes filled (and grown the same 100 nm), and meshed one by one at 40 nm steps.
-> mitochondria/labels20Cell.npz (kept, clipped to the unfilled mask: the dense-body stage reads it),
   mitochondria/mitochondria.ply (µm, volume frame, wound outward)
  python3 -I stages/deriveMitochondria.py candidates/<name>.json"""
import sys
from pathlib import Path

import numpy as np
from scipy import ndimage as ndi
from skimage.measure import marching_cubes

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from lib.candidate import run_of, stage_args  # noqa: E402
from lib.hfseg1 import VOXEL_20_UM  # noqa: E402
from lib.meshIo import outward, signed_volume, write_ply  # noqa: E402
from stages.deriveNucleus import MASK80, mask_on_stack  # noqa: E402
from stages.fetchEm import STACK20  # noqa: E402
from stages.segmentMitochondria import LABELS20  # noqa: E402

LABELS20_CELL = 'mitochondria/labels20Cell.npz'
MITOCHONDRIA = 'mitochondria/mitochondria.ply'
# 100 nm in x, y (5 voxels) and one section either side in z: how far outside the cell's mask a
# mitochondrion pressed against the membrane may reach.
GROW_RADIUS_VOXELS, GROW_SECTIONS = 5, 3
MIN_SHARE_INSIDE = 0.5
# Each section's mask is closed over this many voxels before its holes are filled.
SECTION_CLOSING = 2
# Meshing: a light blur (z less, its voxel is 2.5x taller), surfaces at 40 nm steps.
BLUR, MESH_STEP, PAD = (1.0, 1.0, 0.7), 2, 3


def grow(mask):
    yy, xx = np.mgrid[-GROW_RADIUS_VOXELS:GROW_RADIUS_VOXELS + 1, -GROW_RADIUS_VOXELS:GROW_RADIUS_VOXELS + 1]
    disc = (yy ** 2 + xx ** 2) <= GROW_RADIUS_VOXELS ** 2
    return ndi.binary_dilation(mask, np.repeat(disc[:, :, None], GROW_SECTIONS, 2))


def label_meshes(labels, ids, origin_um):
    """One marching-cubes surface per id in `labels` (20 nm voxels), concatenated, µm."""
    boxes = ndi.find_objects(labels)
    vertices, faces, count = [], [], 0
    for i in ids:
        box = boxes[i - 1]
        if box is None:
            continue
        pad = tuple(slice(max(s.start - PAD, 0), s.stop + PAD) for s in box)
        field = ndi.gaussian_filter(np.pad(labels[pad] == i, 1).astype(np.float32), BLUR)
        if field.max() < 0.5:
            continue
        try:
            v, f, _, _ = marching_cubes(field, 0.5, spacing=tuple(VOXEL_20_UM), step_size=MESH_STEP)
        except RuntimeError:  # smaller than one 40 nm step
            continue
        base = np.array([p.start - 1 for p in pad]) * VOXEL_20_UM
        vertices.append(v + base + origin_um)
        faces.append(f + count)
        count += len(v)
    return np.concatenate(vertices), np.concatenate(faces), len(vertices)


def derive_mitochondria(run):
    stack = np.load(run.cache / STACK20)
    cell, origin20 = stack['cell'], stack['origin20']
    raw = np.load(run.cache / LABELS20)['labels']
    count = int(raw.max()) + 1
    total = np.bincount(raw.ravel(), minlength=count)
    grown = grow(cell)
    inside = np.bincount(raw[grown].ravel(), minlength=count)
    ids = np.arange(1, count)
    kept = ids[(total[1:] > 0) & (inside[1:] / np.maximum(total[1:], 1) >= MIN_SHARE_INSIDE)]
    clipped = np.where(np.isin(raw, kept) & grown, raw, 0).astype(np.uint16)
    np.savez_compressed(run.path(LABELS20_CELL), labels=clipped)

    filled = np.zeros_like(cell)
    for z in range(cell.shape[2]):
        filled[:, :, z] = ndi.binary_fill_holes(ndi.binary_closing(cell[:, :, z], iterations=SECTION_CLOSING))
    lut = np.zeros(count, np.uint16)
    lut[kept] = kept
    whole = np.where(grow(filled), lut[raw], 0).astype(np.uint16)
    vertices, faces, meshed = label_meshes(whole, kept, origin20 * VOXEL_20_UM)
    write_ply(run.path(MITOCHONDRIA), vertices, outward(vertices, faces))

    mask = np.load(run.cache / MASK80)
    nucleus = mask_on_stack(mask['nucleus'], mask['origin40'], cell, origin20)
    voxel = VOXEL_20_UM.prod()
    volumes = np.bincount(whole.ravel(), minlength=count)[kept] * voxel
    run.finish('mitochondria', dict(
        instances=int(count - 1), kept=int(len(kept)), meshed=meshed, volumeUm3=round(float(volumes.sum()), 1),
        meshVolumeUm3=round(abs(signed_volume(vertices, faces)), 1),
        shareOfCytoplasm=round(float(volumes.sum() / ((filled & ~nucleus).sum() * voxel)), 3),
        insideNucleusUm3=round(float(((whole > 0) & nucleus).sum() * voxel), 2),
        volumeUm3P10P50P90=np.round(np.percentile(volumes, [10, 50, 90]), 4).tolist(),
        vertices=int(len(vertices)), faces=int(len(faces))))


if __name__ == '__main__':
    derive_mitochondria(run_of(stage_args(__doc__.splitlines()[0]).parse_args()))
