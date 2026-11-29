#!/usr/bin/env python3
"""bakeGanglionCell.py: one human foveal ganglion cell (HFseg1 cell 504403158273476825) as the bench's
cell scene, eye/cells/ganglion-cell.glb: six nodes (membrane, dendrites, nucleus, nucleolus,
mitochondria, dense bodies), float32 POSITION + NORMAL, uint32 indices, micrometres, nucleus centre at
the origin, every part wound outward, each surfaced as SURFACE_OF says. NOT REDISTRIBUTABLE: HFseg1
states no data licence, so the inputs and the GLB stay local (never committed, synced or uploaded).
Inputs: the meshes the 2026-11-29 eye-layer session extracted, kept in data/raw/eye/cells/hfseg1-ganglion/
(see main()). Needs numpy, scipy, scikit-image and Blender 5.x (decimation: blender/decimate_cell_parts.py).
  python3 -I packages/eye-bench/scripts/bakeGanglionCell.py [--internals <dir>] [--dense <dir>] [--blender <bin>]
"""
import argparse
import json
import struct
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
from scipy import ndimage
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from skimage.measure import marching_cubes

sys.path.insert(0, str(Path(__file__).resolve().parent))
from meshCleanup import cleaned_organelles, compact, piece_table  # noqa: E402

REPO = Path(__file__).resolve().parents[3]
CELL = '504403158273476825'
INPUTS = REPO / 'data/raw/eye/cells/hfseg1-ganglion'
# The mitochondria PLYs are in their fetch box's frame; this is that box's corner in the volume, µm.
MITO_BOX_ORIGIN_UM = np.array([113.56, 149.68, 47.4])
# The membrane's voxel: under a thin dendrite's ~0.3 µm, and the grid (~0.1 G voxels) fits in memory.
VOXEL_UM = 0.15
# The ghost neighbours' voxel, twice the chain's: thin dendrites stay, a ganglion cell's grid is ~20 M voxels.
GHOST_VOXEL_UM = 0.3
# Closing seals the segmentation's holes up to about twice this many voxels; small cavities fill.
CLOSING_VOXELS = 2
# The raw shell's own specks and cavity linings: pieces under this many vertices are dropped.
MIN_PIECE_VERTICES = 10000
# A light smoothing of the solid before its surface is taken, voxels: steps go, the shape stays.
SMOOTHING_VOXELS = 0.6
# Mitochondrion pieces under this volume are segmentation fragments and dropped: the pieces' volumes
# fall off a flat floor of slivers (1e-6 to ~3e-3 µm³, most under one section deep) onto the real
# population's rise from ~4e-3 (peak ~0.15); a ball this size is 0.16 µm across (2026-11-29 trial).
MITO_FRAGMENT_UM3 = 0.002
# Faces within this radius of the nucleus centre are the cell body's membrane, the rest its
# dendrites and axon (the radius the Blender scene split at).
BODY_RADIUS_UM = 12.0
# Triangles per part after decimation: about 470k in all. 400k on the mitochondria (+3.6 MB) left their
# close-up outlines as polygonal as at 250k: the corners are the cleaned shape's, not the decimation's.
TARGET_TRIANGLES = {
    'membrane': 90000,
    'dendrites': 70000,
    'nucleus': 30000,
    'nucleolus': 4000,
    'mitochondria': 250000,
    'denseBodies': 20000,
}
GLB_MAGIC, GLB_JSON, GLB_BIN = 0x46546C67, 0x4E4F534A, 0x004E4942


def read_ply(path):
    """Vertices and triangles of a binary little-endian PLY with float xyz and uchar/int face lists."""
    data = Path(path).read_bytes()
    end = data.index(b'end_header\n') + len(b'end_header\n')
    lines = data[:end].decode('ascii').splitlines()
    vertex_count = face_count = 0
    vertex_props = []
    element = None
    for line in lines:
        words = line.split()
        if words[:1] == ['element']:
            element = words[1]
            if element == 'vertex':
                vertex_count = int(words[2])
            elif element == 'face':
                face_count = int(words[2])
        elif words[:1] == ['property'] and element == 'vertex':
            if words[1] != 'float':
                raise ValueError(f'{path}: vertex property {words[2]} is {words[1]}, not float')
            vertex_props.append(words[2])
    vertices = np.frombuffer(data, '<f4', vertex_count * len(vertex_props), end)
    vertices = vertices.reshape(-1, len(vertex_props))[:, :3].astype(np.float64)
    faces = np.frombuffer(data, [('n', 'u1'), ('i', '<i4', 3)], face_count, end + vertices.size * 4)
    if np.any(faces['n'] != 3):
        raise ValueError(f'{path}: not all faces are triangles')
    return vertices, faces['i'].astype(np.int64)


def components(vertex_count, faces):
    """The connected piece each vertex belongs to."""
    a = faces[:, [0, 1, 2]].ravel()
    b = faces[:, [1, 2, 0]].ravel()
    graph = coo_matrix((np.ones(len(a)), (a, b)), shape=(vertex_count, vertex_count))
    return connected_components(graph, directed=False)[1]


def signed_volumes(vertices, faces, labels):
    """Each piece's signed volume (positive when wound outward)."""
    p = vertices[faces]
    tets = np.einsum('ij,ij->i', p[:, 0], np.cross(p[:, 1], p[:, 2])) / 6.0
    return np.bincount(labels[faces[:, 0]], tets, labels.max() + 1)


def wound_outward(vertices, faces):
    """`faces` with every piece that encloses a negative volume flipped."""
    labels = components(len(vertices), faces)
    inward = signed_volumes(vertices, faces, labels)[labels[faces[:, 0]]] < 0
    out = faces.copy()
    out[inward] = out[inward][:, [0, 2, 1]]
    return out


def volume_centroid(vertices, faces):
    p = vertices[faces]
    tets = np.einsum('ij,ij->i', p[:, 0], np.cross(p[:, 1], p[:, 2])) / 6.0
    return (tets[:, None] * p.sum(1) / 4.0).sum(0) / tets.sum()


def membrane_solid(vertices, faces, name='membrane', voxel_um=VOXEL_UM):
    """The raw shell's surface marked into voxels, its holes closed and inside filled: a solid."""
    labels = components(len(vertices), faces)
    big = np.bincount(labels) >= MIN_PIECE_VERTICES
    faces = faces[big[labels[faces[:, 0]]]]
    pad = (CLOSING_VOXELS + 3) * voxel_um
    origin = vertices[faces].reshape(-1, 3).min(0) - pad
    shape = np.ceil((vertices[faces].reshape(-1, 3).max(0) + pad - origin) / voxel_um).astype(int)
    shell = np.zeros(shape, bool)
    # Points on each triangle no farther apart than half a voxel, so the marked shell has no gaps.
    p = vertices[faces]
    longest = np.max(np.linalg.norm(p - p[:, [1, 2, 0]], axis=2), axis=1)
    steps = np.maximum(1, np.ceil(longest / (0.5 * voxel_um))).astype(int)
    for n in np.unique(steps):
        tri = p[steps == n]
        i, j = np.meshgrid(np.arange(n + 1), np.arange(n + 1), indexing='ij')
        keep = i + j <= n
        u, v = i[keep] / n, j[keep] / n
        points = (tri[:, None, 0] * (1 - u - v)[None, :, None] + tri[:, None, 1] * u[None, :, None]
                  + tri[:, None, 2] * v[None, :, None]).reshape(-1, 3)
        index = np.floor((points - origin) / voxel_um).astype(int)
        shell[index[:, 0], index[:, 1], index[:, 2]] = True
    ball = ndimage.generate_binary_structure(3, 1)
    closed = ndimage.binary_closing(shell, ball, CLOSING_VOXELS)
    solid = ndimage.binary_fill_holes(closed)
    pieces, count = ndimage.label(solid)
    sizes = np.bincount(pieces.ravel())
    sizes[0] = 0
    solid = pieces == np.argmax(sizes) if count > 0 else solid
    print(f'{name}: grid {shape.tolist()}, shell {shell.sum()} voxels, solid {solid.sum() * voxel_um ** 3:.0f} µm³'
          f' (filled {solid.sum() / max(closed.sum(), 1):.1f}x the closed shell), {count} pieces kept 1')
    return solid, origin


def solid_surface(solid, origin, voxel_um=VOXEL_UM):
    field = ndimage.gaussian_filter(solid.astype(np.float32), SMOOTHING_VOXELS)
    vertices, faces, _, _ = marching_cubes(field, 0.5, spacing=(voxel_um,) * 3)
    return vertices.astype(np.float64) + origin, faces.astype(np.int64)


def voxel_surface(voxel_um):
    """A whole cell re-surfaced through voxels: smooth, its holes and cavities shut, and up to half a
    voxel outside the data (+22 % volume on the ganglion cell)."""
    return lambda vertices, faces, part: solid_surface(*membrane_solid(vertices, faces, part, voxel_um), voxel_um)


def cleaned_surface(vertices, faces, part):
    """An organelle file by meshCleanup.py: true size, its pockets kept."""
    return cleaned_organelles(vertices, faces)


# Each part's surface, chosen here only (owner's ruling, 2026-11-29 trial round two). Cell walls stay
# voxel re-surfaced: meshCleanup.py tore the thin dendrites and pitted the see-through film round each
# mitochondrion. The organelles inside are cleaned to their true size, so they sit inside the fatter wall.
SURFACE_OF = {
    'ganglionCell': voxel_surface(VOXEL_UM),
    'bipolarCell': voxel_surface(VOXEL_UM),
    'conePedicle': voxel_surface(VOXEL_UM),
    'neighbourCell': voxel_surface(GHOST_VOXEL_UM),
    'nucleus': cleaned_surface,
    'nucleolus': cleaned_surface,
    'mitochondria': cleaned_surface,
    'denseBodies': cleaned_surface,
}


def surfaced(part, vertices, faces, name=None):
    """`part`'s surface by SURFACE_OF (`name` labels the log)."""
    return SURFACE_OF[part](vertices, faces, name or part)


def without_fragments(vertices, faces, min_um3):
    """Only the pieces enclosing at least `min_um3`."""
    labels, volume, _, _, _ = piece_table(vertices, faces)
    keep = volume[labels] >= min_um3
    print(f'fragments: {np.sum(volume < min_um3)} of {len(volume)} pieces under {min_um3} µm³ dropped,'
          f' {volume[volume < min_um3].sum():.3f} of {volume.sum():.2f} µm³')
    return compact(vertices, faces[keep])


def decimated(parts, blender, targets=TARGET_TRIANGLES):
    """Each part decimated to its triangle target in Blender (collapse), as (vertices, faces)."""
    with tempfile.TemporaryDirectory() as work:
        jobs = []
        for name, (vertices, faces) in parts.items():
            np.savez(Path(work) / f'{name}.npz', v=vertices, f=faces)
            jobs.append({'name': name, 'ratio': min(1.0, targets[name] / len(faces))})
        (Path(work) / 'jobs.json').write_text(json.dumps(jobs))
        script = Path(__file__).parent / 'blender/decimate_cell_parts.py'
        subprocess.run([blender, '--background', '--factory-startup', '--python', str(script), '--', work],
                       check=True)
        out = {}
        for name in parts:
            d = np.load(Path(work) / f'{name}.dec.npz')
            out[name] = (d['v'].astype(np.float64), d['f'].astype(np.int64))
        return out


def vertex_normals(vertices, faces):
    p = vertices[faces]
    face_normals = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])
    normals = np.zeros_like(vertices)
    for k in range(3):
        np.add.at(normals, faces[:, k], face_normals)
    length = np.linalg.norm(normals, axis=1, keepdims=True)
    return normals / np.where(length > 0, length, 1.0)


def face_ordered(vertices, faces):
    """The vertices renumbered in the order the faces first use them, so a face's corners sit together in
    memory: meshCleanup.welded leaves them sorted by position, which slowed the bench's load-time tone pass."""
    used, first = np.unique(faces.ravel(), return_index=True)
    old = used[np.argsort(first)]
    new = np.empty(len(vertices), np.int64)
    new[old] = np.arange(len(old))
    return vertices[old], new[faces]


def write_glb(path, parts, generator='bakeGanglionCell.py'):
    """One node and mesh per part, untransformed, in the order given, its vertices in face order."""
    parts = {name: face_ordered(*part) for name, part in parts.items()}
    blob = bytearray()
    views, accessors, meshes, nodes = [], [], [], []

    def add(array, target, kind, component, bounds):
        offset = len(blob)
        blob.extend(array.tobytes())
        while len(blob) % 4:
            blob.append(0)
        views.append({'buffer': 0, 'byteOffset': offset, 'byteLength': array.nbytes, 'target': target})
        accessor = {'bufferView': len(views) - 1, 'componentType': component, 'count': len(array), 'type': kind}
        if bounds:
            accessor.update(min=array.min(0).tolist(), max=array.max(0).tolist())
        accessors.append(accessor)
        return len(accessors) - 1

    for name, (vertices, faces) in parts.items():
        position = add(vertices.astype(np.float32), 34962, 'VEC3', 5126, True)
        normal = add(vertex_normals(vertices, faces).astype(np.float32), 34962, 'VEC3', 5126, False)
        indices = add(faces.astype(np.uint32).ravel(), 34963, 'SCALAR', 5125, False)
        meshes.append({'name': name, 'primitives': [
            {'attributes': {'POSITION': position, 'NORMAL': normal}, 'indices': indices, 'mode': 4}]})
        nodes.append({'name': name, 'mesh': len(meshes) - 1})
    doc = {'asset': {'version': '2.0', 'generator': generator}, 'scene': 0,
           'scenes': [{'nodes': list(range(len(nodes)))}], 'nodes': nodes, 'meshes': meshes,
           'accessors': accessors, 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}]}
    text = json.dumps(doc, separators=(',', ':')).encode()
    text += b' ' * (-len(text) % 4)
    total = 12 + 8 + len(text) + 8 + len(blob)
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    Path(path).write_bytes(struct.pack('<III', GLB_MAGIC, 2, total) + struct.pack('<II', len(text), GLB_JSON)
                           + text + struct.pack('<II', len(blob), GLB_BIN) + bytes(blob))


def ganglion_parts(internals, dense, blender):
    """The cell's decimated parts in TARGET_TRIANGLES order (µm, nucleus centre at the origin), and
    that centre in the volume frame."""
    envelope = internals / f'nucleus/nuclear_envelope_{CELL}.ply'
    nucleus = read_ply(envelope if envelope.exists() else internals / f'nucleus_{CELL}.ply')
    filled = internals / f'mito/mitochondria_{CELL}_filled.ply'
    if not filled.exists():
        print('mitochondria: no filled PLY, so the hollow rings stay open')
    mito_v, mito_f = read_ply(filled if filled.exists() else internals / f'mito/mitochondria_{CELL}.ply')
    parts = {'nucleus': nucleus, 'mitochondria': (mito_v + MITO_BOX_ORIGIN_UM, mito_f)}
    nucleolus = internals / f'nucleus/nucleolus_{CELL}.ply'
    if nucleolus.exists():
        parts['nucleolus'] = read_ply(nucleolus)
    parts['denseBodies'] = (np.load(dense / 'dense_v.npy').astype(np.float64),
                            np.load(dense / 'dense_f.npy').astype(np.int64))
    # The frame's origin is the data's own nucleus, before cleanup, so a change of cleanup moves no landmark.
    centre = volume_centroid(parts['nucleus'][0], wound_outward(*parts['nucleus']))
    print('nucleus centre (volume frame, µm):', np.round(centre, 3).tolist())
    # Cleaned while still wound as segmented: an inward-wound piece inside another is a cavity lining.
    parts = {name: surfaced(name, *part) for name, part in parts.items()}
    parts['mitochondria'] = without_fragments(*parts['mitochondria'], MITO_FRAGMENT_UM3)
    # Some source PLYs are wound inward: every closed piece is turned to enclose a positive volume.
    parts = {name: (vertices, wound_outward(vertices, faces)) for name, (vertices, faces) in parts.items()}

    shell_v = np.load(internals / f'mesh_{CELL}_v.npy').astype(np.float64) / 1000.0
    shell_f = np.load(internals / f'mesh_{CELL}_f.npy').astype(np.int64)
    surface_v, surface_f = surfaced('ganglionCell', shell_v, shell_f, 'membrane')
    surface_v -= centre
    radius = np.linalg.norm(surface_v[surface_f].mean(1), axis=1)
    surface_f = wound_outward(surface_v, surface_f)
    body = compact(surface_v, surface_f[radius <= BODY_RADIUS_UM])
    tree = compact(surface_v, surface_f[radius > BODY_RADIUS_UM])

    oriented = {'membrane': body, 'dendrites': tree}
    for name, (vertices, faces) in parts.items():
        oriented[name] = (vertices - centre, faces)
    out = decimated(oriented, blender)
    # The membrane is split open where the dendrites leave it; closed parts stay closed.
    for name, (vertices, faces) in out.items():
        labels = components(len(vertices), faces)
        print(f'{name}: {len(faces)} triangles, {len(vertices)} vertices, {labels.max() + 1} pieces,'
              f' volume {signed_volumes(vertices, faces, labels).sum():.1f} µm³')
    return {name: out[name] for name in TARGET_TRIANGLES if name in out}, centre


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument('--internals', default=str(INPUTS), help='the extracted meshes: mesh_*.npy, nucleus/, mito/')
    parser.add_argument('--dense', default=str(INPUTS),
                        help='the dense bodies: dense_v.npy, dense_f.npy (µm, volume frame)')
    parser.add_argument('--out', default=str(REPO / 'public/data/eye/cells/ganglion-cell.glb'))
    parser.add_argument('--blender', default='/Applications/Blender.app/Contents/MacOS/Blender')
    args = parser.parse_args()
    parts, _ = ganglion_parts(Path(args.internals), Path(args.dense), args.blender)
    write_glb(args.out, parts)
    print(f'wrote {args.out}: {sum(len(f) for _, f in parts.values())} triangles, {Path(args.out).stat().st_size} bytes')


if __name__ == '__main__':
    main()
