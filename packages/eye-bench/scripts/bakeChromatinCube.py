#!/usr/bin/env python3
"""bakeChromatinCube.py: the 1 µm chromatin cube the bench tiles through a cell nucleus, as
eye/cells/chromatin-cube.bin (layout in README.md, parsed by parseChromatinCube.ts). Its input is the
cube generator's own output (generate_chain.py -> crop_cube.py -> prep_scene_data.py: scene_data.npz
for the placements, make_meshes.py's meshes.npz for the machines' shapes), never the .blend. Generated
chain + CC0 PDB shapes, no HFseg1 data: it could be hosted, but stays local like the other bakes.
Deterministic: the same inputs give the same bytes.
  python3 -I packages/eye-bench/scripts/bakeChromatinCube.py --scene <scene_data.npz> --meshes <meshes.npz>
"""
import argparse
import struct
from pathlib import Path

import numpy as np
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation

REPO = Path(__file__).resolve().parents[3]
MAGIC, VERSION = 0x4D524843, 2  # 'CHRM'; 2 added the neighbourhood words (9-11) and the near density
CHUNK_ITEMS = 64
ITEM_WORDS = 12
EMPTY_KIND = 255
HAS_LINKER = 1 << 8
# Neighbourhood measures, from the nucleosome centres round each item. Near: the chromatin volume
# fraction within 30 nm (shading's occlusion). Packing: the same within 74 nm, the sphere of
# ChromEMT's 120 nm cube (Ou 2017, whose CVC runs 12-52 % in interphase); both stored over 0-0.6.
# Far shape: the principal axes of the 12 nearest centres (the chain's local run), aspect capped.
NEAR_NM, PACKING_NM, FAR_NEIGHBOURS = 30.0, 74.0, 12
NUCLEOSOME_NM3 = 560.0  # an 11 x 5.7 nm disc plus its share of linker (literature.md section 2)
FRACTION_FULL = 0.6
FAR_MIN_RATIO = 0.25
# Kinds in shader order: the nucleosome's shape is the generator's far ellipsoid (12 x 6.6 nm),
# each machine the principal-axis box of its PDB surface.
MACHINES = (('cohesin', 'cohesin', 1), ('ctcf', 'ctcf', 2), ('pol2', 'pol', 3))  # mesh, scene key, kind
MORTON_BITS = 10
SEED = 20261129


def principal_ellipsoid(vertices):
    """The axes (columns, right-handed) and half extents along them of a centred point set."""
    centred = vertices - vertices.mean(0)
    _, vectors = np.linalg.eigh(centred.T @ centred)
    vectors = vectors[:, ::-1]
    if np.linalg.det(vectors) < 0:
        vectors[:, 2] *= -1
    along = centred @ vectors
    return vectors, 0.5 * (along.max(0) - along.min(0))


def morton(cells):
    code = np.zeros(len(cells), np.int64)
    for bit in range(MORTON_BITS):
        for axis in range(3):
            code |= ((cells[:, axis] >> bit) & 1) << (3 * bit + axis)
    return code


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--scene', required=True, type=Path)
    parser.add_argument('--meshes', required=True, type=Path)
    parser.add_argument('--out', type=Path, default=REPO / 'public/data/eye/cells/chromatin-cube.bin')
    args = parser.parse_args()
    scene, meshes = np.load(args.scene), np.load(args.meshes)
    cube = float(scene['cube'])
    a, c = (float(v) for v in meshes['far_a_c'])
    kinds = [(a, a, c)]
    positions = [scene['pos']]
    rotations = [scene['R']]
    kind_of = [np.zeros(len(scene['pos']), np.int64)]
    for mesh, key, kind in MACHINES:
        axes, half = principal_ellipsoid(meshes[f'{mesh}_v'])
        kinds.append(tuple(float(v) for v in half))
        placed = Rotation.from_euler('xyz', scene[f'{key}_e']).as_matrix()
        positions.append(scene[f'{key}_p'])
        rotations.append(placed @ axes)
        kind_of.append(np.full(len(placed), kind))
    pos = np.concatenate(positions)
    rot = np.concatenate(rotations)
    kind = np.concatenate(kind_of)

    # Each nucleosome's outgoing linker, ends relative to its centre; a second one (a branch) is dropped.
    nucleosomes = len(scene['pos'])
    link = np.zeros((len(pos), 6))
    linked = np.zeros(len(pos), bool)
    dropped = 0
    lp, starts, counts = scene['lp'], scene['lk_s'], scene['lk_n']
    for k, bead in enumerate(scene['lk_a']):
        if linked[bead]:
            dropped += 1
            continue
        linked[bead] = True
        link[bead, :3] = lp[starts[k]] - pos[bead]
        link[bead, 3:] = lp[starts[k] + counts[k] - 1] - pos[bead]
    reach = np.linalg.norm(link[linked, :3], axis=1)

    # Morton order, chunks of 64, each chunk's items in a seeded shuffle so any prefix of a chunk is
    # a fair sample of it (the level-of-detail thinning keeps prefixes).
    order = np.argsort(morton(np.clip((pos / cube * (1 << MORTON_BITS)).astype(np.int64), 0, (1 << MORTON_BITS) - 1)), kind='stable')
    chunk_count = -(-len(order) // CHUNK_ITEMS)
    padded = np.full(chunk_count * CHUNK_ITEMS, -1, np.int64)
    padded[: len(order)] = order
    rng = np.random.default_rng(SEED)
    chunks = padded.reshape(chunk_count, CHUNK_ITEMS)
    for row in chunks:
        rng.shuffle(row)
    chunk_offsets = rng.random(chunk_count)

    half_cube = 0.5 * cube
    words = np.zeros((chunk_count * CHUNK_ITEMS, ITEM_WORDS), np.uint32)
    words[:, 3] = EMPTY_KIND
    real = padded >= 0
    src = padded[real]
    centred = (pos[src] - half_cube).astype('<f4')
    words[real, 0:3] = centred.view('<u4')
    words[real, 3] = kind[src] | np.where(linked[src], HAS_LINKER, 0)
    quat = Rotation.from_matrix(rot[src]).as_quat()  # x, y, z, w
    quat *= np.where(quat[:, 3:4] < 0, -1, 1)
    snorm = np.round(np.clip(quat, -1, 1) * 32767).astype('<i2').view('<u2').astype(np.uint32)
    words[real, 4] = snorm[:, 0] | (snorm[:, 1] << 16)
    words[real, 5] = snorm[:, 2] | (snorm[:, 3] << 16)
    halves = link[src].astype('<f2').view('<u2').astype(np.uint32)
    words[real, 6] = halves[:, 0] | (halves[:, 1] << 16)
    words[real, 7] = halves[:, 2] | (halves[:, 3] << 16)
    words[real, 8] = halves[:, 4] | (halves[:, 5] << 16)

    tree = cKDTree(scene['pos'])
    byte = lambda share: np.clip(np.round(share / FRACTION_FULL * 255), 0, 255).astype(np.uint32)
    fraction = lambda r: (tree.query_ball_point(pos, r, return_length=True) * NUCLEOSOME_NM3) / (4 / 3 * np.pi * r**3)
    near, packing = byte(fraction(NEAR_NM)), byte(fraction(PACKING_NM))
    _, nearest = tree.query(pos, FAR_NEIGHBOURS)
    spread = scene['pos'][nearest] - scene['pos'][nearest].mean(1, keepdims=True)
    values, vectors = np.linalg.eigh(np.einsum('nki,nkj->nij', spread, spread))
    vectors = vectors[:, :, ::-1]
    vectors[np.linalg.det(vectors) < 0, :, 2] *= -1
    ratios = np.clip(np.sqrt(np.maximum(values[:, ::-1], 0) / values[:, -1:]), FAR_MIN_RATIO, 1)
    # A machine keeps its own shape and turn when it grows.
    machine = kind > 0
    vectors[machine] = rot[machine]
    own = np.array([sorted(k, reverse=True) for k in kinds])[kind[machine]]
    ratios[machine] = own / own[:, :1]
    far_quat = Rotation.from_matrix(vectors[src]).as_quat()
    far_quat *= np.where(far_quat[:, 3:4] < 0, -1, 1)
    far_snorm = np.round(far_quat * 32767).astype('<i2').view('<u2').astype(np.uint32)
    ratio_bytes = np.round(ratios[src] * 255).astype(np.uint32)
    words[real, 3] |= near[src] << 16
    words[real, 9] = far_snorm[:, 0] | (far_snorm[:, 1] << 16)
    words[real, 10] = far_snorm[:, 2] | (far_snorm[:, 3] << 16)
    words[real, 11] = ratio_bytes[:, 1] | (ratio_bytes[:, 2] << 8) | (packing[src] << 16)

    # Chunk bounds round the item centres, padded by the largest item half-extent and linker reach.
    pad = max(max(k) for k in kinds) + float(np.abs(link).max())
    table = np.zeros((chunk_count, 8), '<f4')
    for i, row in enumerate(chunks):
        inside = pos[row[row >= 0]] - half_cube
        table[i, 0:3] = inside.min(0) - pad
        table[i, 3] = chunk_offsets[i]
        table[i, 4:7] = inside.max(0) + pad

    args.out.parent.mkdir(parents=True, exist_ok=True)
    with open(args.out, 'wb') as f:
        f.write(struct.pack('<IIfIII', MAGIC, VERSION, cube, CHUNK_ITEMS, chunk_count, len(kinds)))
        f.write(np.array([[*k, 0.0] for k in kinds], '<f4').tobytes())
        f.write(table.tobytes())
        f.write(words.astype('<u4').tobytes())
    print(f'{nucleosomes} nucleosomes, {len(pos) - nucleosomes} machines, {chunk_count} chunks of {CHUNK_ITEMS}')
    print(f'linkers {int(linked.sum())}, branches dropped {dropped}, start reach median {np.median(reach):.2f} nm')
    print('kind half extents nm', [tuple(round(v, 2) for v in k) for k in kinds], f'chunk pad {pad:.1f} nm')
    for name, b in (('near', near), ('packing', packing)):
        share = b[:nucleosomes] / 255 * FRACTION_FULL
        print(f'{name} volume fraction p5/50/95/max', np.percentile(share, [5, 50, 95, 100]).round(3))
    print('far aspect (middle/long, short/long) median', np.median(ratios[:nucleosomes], 0)[1:].round(2))
    print(f'{args.out} {args.out.stat().st_size} bytes')


if __name__ == '__main__':
    main()
