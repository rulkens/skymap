#!/usr/bin/env python3
"""bakeGanglionChain.py: the bench's ganglion cell with the chain that feeds it (HFseg1: cone
504403158274415827 -> FMB bipolar 504403158270893700, 20 synapses -> the cell, 40), as
eye/cells/ganglion-chain.glb + ganglion-chain.json. One frame: µm, HFseg1 volume axes, the
ganglion nucleus centre at the origin, every part wound outward, each surfaced as SURFACE_OF says.
The cone body, Henle fibre and segments are MODELLED (HFseg1 holds only the pedicle), placed by the
v5 recipe. The JSON carries the rigid transform to the eye frame (mm) at the v5 place, the parts,
the synapse sites and the landmarks. NOT REDISTRIBUTABLE (no HFseg1 data licence): inputs and
outputs stay local. Needs numpy, scipy, scikit-image and Blender 5.x (blender/decimate_cell_parts.py).
  python3 -I packages/eye-bench/scripts/bakeGanglionChain.py [--internals <dir>] [--dense <dir>] \
    [--chain <dir>] [--placement <ref_v5.json>]   (defaults: data/raw/eye/cells/)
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
from modelledCone import CHAIN_SIZES, SOURCES as CONE_SOURCES, cone_parts  # noqa: E402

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


def write_glb(path, parts, generator):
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


CONE, BIPOLAR = '504403158274415827', '504403158270893700'
CHAIN_INPUTS = REPO / 'data/raw/eye/cells/hfseg1-chain'
GANGLION_NAMES = {'membrane': 'ganglionMembrane', 'dendrites': 'ganglionDendrites', 'nucleus': 'ganglionNucleus',
                  'nucleolus': 'ganglionNucleolus', 'mitochondria': 'ganglionMitochondria',
                  'denseBodies': 'ganglionDenseBodies'}
CHAIN_TARGETS = {'bipolarCell': 60000, 'conePedicle': 12000}
# The synapse table's units: 10 x 10 x 50 nm.
SYNAPSE_UM = np.array([0.01, 0.01, 0.05])
# Landmarks resampled on this grid (µm) so the eye-frame fit weighs the chain by volume, not by facets.
FIT_GRID_UM = 2.0
# The eye model (src/layers/eye/globe/data/retinaOct/): retina ellipsoid and OCT patch disc, mm.
RETINA_SEMI_AXIS_EQ_MM, RETINA_SEMI_AXIS_Z_MM, RETINA_POLE_Z_MM = (11.4 + 11.18) / 2, 10.04, -23.0
PATCH_RADIUS_MM = 1.35
BAND_LABELS = ['nerve fibres, ganglion cells, inner plexiform', 'inner nuclear, outer plexiform',
               'outer nuclear, Henle fibres', 'photoreceptor segments', 'retinal pigment epithelium', 'choroid']


class Oct:
    """The OCT boundary maps as prep_v5.py samples them and the eye renderer lays them
    (buildRetinaLayersMesh.ts): v2 frame µm (X nasal, Y inferior, Z deeper, Z = 0 at the pit's ILM)."""

    def __init__(self, sidecar_path):
        side = json.loads(Path(sidecar_path).read_text())
        lay = side['layers']
        self.upx, self.urow = side['umPerPx'], side['umPerRow']
        self.pit = side['pitCentrePx']
        self.names = lay['names']
        raw = np.fromfile(Path(sidecar_path).parent / lay['file'], '<u2')
        self.rows = raw.reshape(len(self.names), lay['height'], lay['width']).astype(np.float64) / lay['codesPerRow']
        self.ilm_pit = float(self.rows_at(0, 0.0, 0.0))
        rim = np.linspace(0, 2 * np.pi, 360, endpoint=False)
        ex, ny = PATCH_RADIUS_MM * 1000 * np.cos(rim), PATCH_RADIUS_MM * 1000 * np.sin(rim)
        self.bm_below_wall_mm = float(np.mean(self.rows_at(5, ex, -ny) - self.rows_at(0, ex, -ny)) * self.urow / 1000)
        steps = 2000
        self.max_psi = 2 * PATCH_RADIUS_MM / RETINA_SEMI_AXIS_Z_MM
        psis = np.arange(steps + 1) / steps * self.max_psi
        pts = wall_frame(psis, np.zeros_like(psis))[0]
        self.arcs = np.concatenate([[0.0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))])
        self.psis = psis

    def rows_at(self, k, X, Y):
        h, w = self.rows.shape[1:]
        a = np.clip(self.pit[0] + np.asarray(X, float) / self.upx, 0, w - 1.001)
        b = np.clip(self.pit[1] + np.asarray(Y, float) / self.upx, 0, h - 1.001)
        a0, b0 = a.astype(int), b.astype(int)
        fa, fb = a - a0, b - b0
        g = self.rows[k]
        return (g[b0, a0] * (1 - fa) * (1 - fb) + g[b0, a0 + 1] * fa * (1 - fb)
                + g[b0 + 1, a0] * (1 - fa) * fb + g[b0 + 1, a0 + 1] * fa * fb)

    def depth(self, k, X, Y):
        """Boundary k's depth below the pit's ILM, µm, at (X, Y)."""
        return (self.rows_at(k, X, Y) - self.ilm_pit) * self.urow

    def band(self, p):
        """The OCT band (index into BAND_LABELS) that holds each v2 point."""
        p = np.atleast_2d(p)
        bounds = np.stack([self.depth(k, p[:, 0], p[:, 1]) for k in range(len(self.names))])
        return np.sum(p[:, 2][None, :] >= bounds, axis=0) - 1

    def eye_of(self, p):
        """v2 points (µm) to the eye frame (mm), as the drawn OCT patch lays a scan column: geodesic
        polar coordinates on the wall, height along its normal from BM, BM parallel to the wall."""
        p = np.atleast_2d(p)
        east, north = p[:, 0] / 1000, -p[:, 1] / 1000
        psi = np.interp(np.hypot(east, north), self.arcs, self.psis)
        point, inward = wall_frame(psi, np.arctan2(north, east))
        rows = self.ilm_pit + p[:, 2] / self.urow
        above = (self.rows_at(5, p[:, 0], p[:, 1]) - rows) * self.urow / 1000 - self.bm_below_wall_mm
        return point + inward * above[:, None]


def wall_frame(psi, phi):
    """retinaWallFrame.ts: the retina ellipsoid's point and inward normal at polar angle psi, azimuth phi."""
    s, c = np.sin(psi), np.cos(psi)
    r = 1 / np.hypot(s / RETINA_SEMI_AXIS_EQ_MM, c / RETINA_SEMI_AXIS_Z_MM)
    x, y, z = r * s * np.cos(phi), r * s * np.sin(phi), -r * c
    g = np.stack([-x / RETINA_SEMI_AXIS_EQ_MM ** 2, -y / RETINA_SEMI_AXIS_EQ_MM ** 2, -z / RETINA_SEMI_AXIS_Z_MM ** 2], -1)
    centre_z = RETINA_POLE_Z_MM + RETINA_SEMI_AXIS_Z_MM
    return np.stack([x, y, centre_z + z], -1), g / np.linalg.norm(g, axis=-1, keepdims=True)


def modelled_cone(pedicle_v, to_v2, oct_, placement):
    """The modelled cone for this pedicle in the v2 frame (µm), shaped by modelledCone.py, placed by
    the v5 recipe (placed_cone)."""
    xmin = pedicle_v[:, 0].min()
    cut = pedicle_v[pedicle_v[:, 0] < xmin + 3].mean(0)
    near = pedicle_v[(pedicle_v[:, 0] > xmin + 8) & (pedicle_v[:, 0] < xmin + 18)].mean(0)
    w0, w1 = to_v2(cut[None])[0], to_v2(near[None])[0]
    d = (w0 - w1) / np.linalg.norm(w0 - w1)
    # This pedicle has no fibre stub of its own (the block's edge cuts it): the block's measured stubs' mean.
    radius = float(np.mean([m['fibre_radius_um'] for m in placement['models']]))
    return placed_cone(w0, d, radius, oct_, placement['dims'])


def soma_site(start, heading, dims, farther_um=0.0):
    """The v5 recipe's soma axis (v2 µm): on the fibre's heading from its start, 150 µm (+ farther_um) from the pit."""
    dl = heading[:2] / np.linalg.norm(heading[:2])
    return start[:2] + dl * (np.hypot(*start[:2]) - dims['soma_ecc_chain'] - farther_um)


def soma_centre_z(oct_, soma_xy, dims, sizes=CHAIN_SIZES):
    """The v5 recipe's soma centre depth: where the v5 sizes put it above the OCT's IS/OS boundary, lowered
    by the sizes' soma_deeper_um."""
    return float(oct_.depth(3, *soma_xy)) - dims['is_len'] - dims['soma_len'] / 2 - 1.0 + sizes['soma_deeper_um']


def placed_cone(start, heading, radius, oct_, dims, soma_xy=None, **shape):
    """A modelled cone from where its real fibre ends (v2 µm), by the v5 recipe: soma at soma_site (or
    soma_xy) and soma_centre_z, the outer segment's tip 0.5 µm short of the RPE boundary. `shape`: the rest
    of cone_parts' arguments (seed, sizes, stub_climb_um, sides); none for the chain's own cone."""
    soma_xy = soma_site(start, heading, dims) if soma_xy is None else soma_xy
    z_isos, z_rpe = float(oct_.depth(3, *soma_xy)), float(oct_.depth(4, *soma_xy))
    soma_cz = soma_centre_z(oct_, soma_xy, dims, shape.get('sizes', CHAIN_SIZES))
    parts, shape_numbers = cone_parts(start, heading, soma_xy, soma_cz, z_isos, z_rpe - 0.5, radius, **shape)
    numbers = dict(fibre_start_v2=start.tolist(), fibre_heading_v2=heading.tolist(), fibre_radius_um=radius,
                   soma_centre_v2=[*soma_xy.tolist(), soma_cz], z_rpe=z_rpe, **shape_numbers)
    return parts, numbers


def read_synapses(path):
    """A neuroglancer precomputed annotation relationship file of lines: {id: (pre point, post point)}, µm."""
    data = Path(path).read_bytes()
    count, = struct.unpack_from('<Q', data, 0)
    records = np.frombuffer(data, [('a', '<f4', 3), ('b', '<f4', 3), ('type', 'u1'), ('pad', 'u1', 3)], count, 8)
    ids = np.frombuffer(data, '<u8', count, 8 + count * 28)
    if 8 + count * 36 != len(data):
        raise ValueError(f'{path}: {len(data)} bytes is not {count} line annotations')
    return {int(i): (r['a'] * SYNAPSE_UM, r['b'] * SYNAPSE_UM) for i, r in zip(ids, records)}


def synapses_between(chain, pre, post):
    """The synapse sites from cell `pre` onto cell `post`, as sorted (pre point, post point) pairs."""
    outgoing = read_synapses(Path(chain) / f'synapses/pre_{pre}.bin')
    incoming = read_synapses(Path(chain) / f'synapses/post_{post}.bin')
    return [incoming[i] for i in sorted(set(outgoing) & set(incoming))]


def rigid_fit(cell_um, eye_mm):
    """The rotation + translation (scale fixed at 1/1000) taking cell µm onto eye mm, least squares."""
    a, b = cell_um / 1000, eye_mm
    ca, cb = a.mean(0), b.mean(0)
    u, _, vt = np.linalg.svd((a - ca).T @ (b - cb))
    flip = np.diag([1, 1, np.sign(np.linalg.det(vt.T @ u.T))])
    rotation = vt.T @ flip @ u.T
    matrix = np.eye(4)
    matrix[:3, :3] = rotation / 1000
    matrix[:3, 3] = cb - rotation @ ca
    return matrix


def apply(matrix, points):
    return points @ matrix[:3, :3].T + matrix[:3, 3]


def rounded(values, digits=4):
    return np.round(np.asarray(values, float), digits).tolist()


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument('--internals', default=str(INPUTS), help='the extracted meshes: mesh_*.npy, nucleus/, mito/')
    parser.add_argument('--dense', default=str(INPUTS),
                        help='the dense bodies: dense_v.npy, dense_f.npy (µm, volume frame)')
    parser.add_argument('--chain', default=str(CHAIN_INPUTS),
                        help='the chain meshes (hfseg1_<type>_<id>_lod0.ply, µm) and synapses/')
    parser.add_argument('--placement', default=str(CHAIN_INPUTS / 'ref_v5.json'),
                        help='the v5 placement: ref_v5.json (block µm -> v2 frame µm)')
    parser.add_argument('--oct', default=str(REPO / 'public/data/eye/retina-oct.json'))
    parser.add_argument('--out', default=str(REPO / 'public/data/eye/cells/ganglion-chain.glb'))
    parser.add_argument('--blender', default='/Applications/Blender.app/Contents/MacOS/Blender')
    args = parser.parse_args()
    chain = Path(args.chain)
    placement = json.loads(Path(args.placement).read_text())
    oct_ = Oct(args.oct)
    v2_from_volume = np.array(placement['matrix'])
    volume_from_v2 = np.linalg.inv(v2_from_volume)

    ganglion, centre = ganglion_parts(Path(args.internals), Path(args.dense), args.blender)
    parts = {GANGLION_NAMES[name]: part for name, part in ganglion.items()}

    def to_v2(volume_um):
        return apply(v2_from_volume, volume_um)

    raw = {}
    for name, path in (('bipolarCell', f'hfseg1_FMB_{BIPOLAR}_lod0.ply'), ('conePedicle', f'hfseg1_LM_cone_{CONE}_lod0.ply')):
        vertices, faces = read_ply(chain / path)
        surface_v, surface_f = surfaced(name, vertices, faces)
        raw[name] = (surface_v - centre, wound_outward(surface_v, surface_f))
    parts.update(decimated(raw, args.blender, CHAIN_TARGETS))

    pedicle_v, _ = read_ply(chain / f'hfseg1_LM_cone_{CONE}_lod0.ply')
    modelled, cone_numbers = modelled_cone(pedicle_v, to_v2, oct_, placement)
    for name, (vertices, faces) in modelled.items():
        cell_v = apply(volume_from_v2, vertices) - centre
        parts[name] = (cell_v, wound_outward(cell_v, faces))

    for name, (vertices, faces) in parts.items():
        labels = components(len(vertices), faces)
        print(f'{name}: {len(faces)} triangles, {len(vertices)} vertices, {labels.max() + 1} pieces,'
              f' volume {signed_volumes(vertices, faces, labels).sum():.1f} µm³')
    write_glb(args.out, parts, 'bakeGanglionChain.py')

    def cell_to_v2(cell_um):
        return to_v2(np.atleast_2d(cell_um) + centre)

    occupied = np.unique(np.floor(np.concatenate([v for v, _ in parts.values()]) / FIT_GRID_UM), axis=0)
    samples = (occupied + 0.5) * FIT_GRID_UM
    eye_from_cell = rigid_fit(samples, oct_.eye_of(cell_to_v2(samples)))
    residual = np.linalg.norm(apply(eye_from_cell, samples) - oct_.eye_of(cell_to_v2(samples)), axis=1) * 1000

    to_bipolar = synapses_between(chain, CONE, BIPOLAR)
    to_ganglion = synapses_between(chain, BIPOLAR, CELL)
    soma_um = {'ganglion': [123.56, 159.68, 57.4], 'bipolar': [86.24, 109.4, 36.4], 'pedicle': [51.27, 73.06, 43.5]}
    landmarks = {
        'ganglionNucleusCentre': np.zeros(3),
        'ganglionSomaTablePoint': np.array(soma_um['ganglion']) - centre,
        'bipolarSomaTablePoint': np.array(soma_um['bipolar']) - centre,
        'conePedicleTablePoint': np.array(soma_um['pedicle']) - centre,
        'synapsesConeToBipolarCentroid': np.mean([b for _, b in to_bipolar], 0) - centre,
        'synapsesBipolarToGanglionCentroid': np.mean([b for _, b in to_ganglion], 0) - centre,
        'coneSomaModelledCentre': apply(volume_from_v2, np.array(cone_numbers['soma_centre_v2'])[None])[0] - centre,
        'coneOuterSegmentTipModelled': apply(volume_from_v2, np.array([[*cone_numbers['soma_centre_v2'][:2],
                                                                        cone_numbers['z_rpe'] - 0.5]]))[0] - centre,
    }
    rows = {}
    for name, cell_um in landmarks.items():
        v2 = cell_to_v2(cell_um)[0]
        exact = oct_.eye_of(v2)[0]
        rows[name] = dict(
            cellUm=rounded(cell_um, 2), eyeMm=rounded(apply(eye_from_cell, cell_um[None])[0], 5),
            fitErrorUm=round(float(np.linalg.norm(apply(eye_from_cell, cell_um[None])[0] - exact) * 1000), 2),
            eccentricityUm=round(float(np.hypot(v2[0], v2[1])), 1),
            temporalUm=round(float(-v2[0]), 1), inferiorUm=round(float(v2[1]), 1),
            depthBelowIlmUm=round(float(v2[2] - oct_.depth(0, v2[0], v2[1])), 1),
            octBand=BAND_LABELS[int(oct_.band(v2)[0])],
            octBoundaryDepthsBelowIlmUm={oct_.names[k]: round(float(oct_.depth(k, v2[0], v2[1]) - oct_.depth(0, v2[0], v2[1])), 1)
                                         for k in range(len(oct_.names))})

    nucleus_v, nucleus_f = parts['ganglionNucleus']
    real = {'bipolarCell': BIPOLAR, 'conePedicle': CONE}
    doc = dict(
        asset=Path(args.out).name,
        licence='HFseg1 states no data licence: local look development only; never commit, sync or upload',
        units='micrometres',
        frame=('HFseg1 volume axes (x toward the fovea is -x, y toward the vitreous is +y, z the section axis), '
               'origin the ganglion nucleus volume centroid'),
        ganglionNucleusCentreVolumeUm=rounded(centre, 4),
        eyeFromCell=dict(
            matrixRowMajor=np.round(eye_from_cell, 9).tolist(),
            maps='cell µm -> eye frame mm (x nasal, y superior, z out of the eye; right eye), a rotation and 1/1000',
            fit=(f'least squares over the chain sampled on a {FIT_GRID_UM} µm grid, against the exact map: v5 block '
                 'placement, then the OCT patch\'s own laying (geodesic polar on the retina wall, height from BM)'),
            residualUm=dict(rms=round(float(np.sqrt(np.mean(residual ** 2))), 2), max=round(float(residual.max()), 2))),
        parts=[dict(name=name, kind='real' if name.startswith('ganglion') or name in real else 'modelled',
                    cell=CELL if name.startswith('ganglion') else real.get(name, CONE),
                    triangles=int(len(f)), vertices=int(len(v))) for name, (v, f) in parts.items()],
        chain=[
            dict(role='cone', id=CONE, type='LM cone', name='OPL LM 10022', proofreading='not yet proofread',
                 real='pedicle (terminal) only', synapsesOut={'to': BIPOLAR, 'count': len(to_bipolar)}),
            dict(role='bipolar', id=BIPOLAR, type='FMB (flat midget bipolar, OFF)', name='INL BC FMB 40477',
                 proofreading='not yet proofread', synapsesIn={'from': CONE, 'count': len(to_bipolar),
                                                              'otherConeInputs': 0},
                 synapsesOut={'to': CELL, 'count': len(to_ganglion)}),
            dict(role='ganglion', id=CELL, type='Outer-OFF Midget', name='GCL GC MG OFF 60326',
                 proofreading='not yet proofread', synapsesIn={'from': BIPOLAR, 'count': len(to_ganglion),
                                                              'shareOfBipolarInput': '40 of 47 bipolar synapses'})],
        synapses=dict(
            note='pre = the presynaptic point, post = the postsynaptic point, cell µm',
            coneToBipolar=[dict(pre=rounded(a - centre, 3), post=rounded(b - centre, 3)) for a, b in to_bipolar],
            bipolarToGanglion=[dict(pre=rounded(a - centre, 3), post=rounded(b - centre, 3)) for a, b in to_ganglion]),
        landmarks=rows,
        modelledCone=dict(
            recipe=('placed by the v5 recipe (soma centre and outer-segment tip from ref_v5.json dims on the OCT); '
                    'shaped by modelledCone.py from published sizes for a human foveal-slope cone and from HFseg1\'s '
                    'other LM cones\' Henle fibres; the outer segment runs the OCT\'s IS/OS to RPE (longer than '
                    'histology), the ELM sits the published inner-segment length above IS/OS'),
            dims=placement['dims'], sources=CONE_SOURCES,
            **{k: (rounded(v, 3) if isinstance(v, list) else round(v, 3)) for k, v in cone_numbers.items()}),
        nucleus=dict(part='ganglionNucleus', what='the nuclear envelope, closed, wound outward',
                     volumeUm3=round(float(signed_volumes(nucleus_v, nucleus_f, np.zeros(len(nucleus_v), int)).sum()), 2),
                     bboxMinUm=rounded(nucleus_v.min(0), 3), bboxMaxUm=rounded(nucleus_v.max(0), 3)),
        provenance=dict(
            source='HFseg1 (Kim et al., 20250805, Human Foveal Retina, NeuroMaps); segmentation seg-export-250805',
            meshes='CloudVolume mesh.get(id, lod=0), µm; repaired, smoothed and decimated as the ganglion membrane',
            synapses='alignment/0/synapses/20250805 precomputed annotations, rel_pre/post_synaptic_cell files',
            placement=('v5: block centre 500 µm temporal on the horizontal meridian, its inner surface on the OCT ILM, '
                       'levelled 9.8° about its radial axis; the block is ~1.3x thicker than this OCT eye, so the cone '
                       'side lands ~34 µm deeper than the OCT OPL'),
            oct='OCTA-500 subject 10334 (right eye) boundaries, retina-oct.json'))
    json_path = Path(args.out).with_suffix('.json')
    json_path.write_text(json.dumps(doc, indent=1, ensure_ascii=False) + '\n')
    print(f'fit residual rms {doc["eyeFromCell"]["residualUm"]["rms"]} µm, max {doc["eyeFromCell"]["residualUm"]["max"]} µm')
    for name, row in rows.items():
        print(name, row['eyeMm'], 'ecc', row['eccentricityUm'], 'depth', row['depthBelowIlmUm'], row['octBand'],
              'fit err', row['fitErrorUm'])
    print(f'wrote {args.out} ({Path(args.out).stat().st_size} bytes) and {json_path}')


if __name__ == '__main__':
    main()
