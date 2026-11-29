#!/usr/bin/env python3
"""bakeGanglionChain.py: the bench's ganglion cell with the chain that feeds it (HFseg1: cone
504403158274415827 -> FMB bipolar 504403158270893700, 20 synapses -> the cell, 40), as
eye/cells/ganglion-chain.glb + ganglion-chain.json. One frame: bakeGanglionCell.py's (µm, volume
axes, the ganglion nucleus centre at the origin). The cone body, Henle fibre and segments are
MODELLED (HFseg1 holds only the pedicle), placed by the v5 recipe. The JSON carries the rigid
transform to the eye frame (mm) at the v5 place, the parts, the synapse sites and the landmarks.
NOT REDISTRIBUTABLE (no HFseg1 data licence): inputs and outputs stay local.
  python3 -I packages/eye-bench/scripts/bakeGanglionChain.py --internals <dir> --dense <dir> \
    --chain <dir> --placement <ref_v5.json>
"""
import argparse
import json
import struct
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from bakeGanglionCell import (CELL, REPO, components, decimated, ganglion_parts,  # noqa: E402
                              membrane_solid, read_ply, signed_volumes, solid_surface, wound_outward, write_glb)

CONE, BIPOLAR = '504403158274415827', '504403158270893700'
GANGLION_NAMES = {'membrane': 'ganglionMembrane', 'dendrites': 'ganglionDendrites', 'nucleus': 'ganglionNucleus',
                  'nucleolus': 'ganglionNucleolus', 'mitochondria': 'ganglionMitochondria',
                  'denseBodies': 'ganglionDenseBodies'}
CHAIN_TARGETS = {'bipolarCell': 60000, 'conePedicle': 12000}
# The synapse table's units: 10 x 10 x 50 nm.
SYNAPSE_UM = np.array([0.01, 0.01, 0.05])
# Henle fibre tube: samples along the curve and around it; primitives' facets as build_v5.py's.
FIBRE_SAMPLES, FIBRE_SIDES, SEGMENT_SIDES = 64, 12, 16
SPHERE_SEGMENTS, SPHERE_RINGS = 24, 12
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


def capped_tube(rings):
    """A closed tube through rings (n, sides, 3): quads between rings, a fan cap at each end."""
    n, sides, _ = rings.shape
    vertices = np.concatenate([rings.reshape(-1, 3), rings[0].mean(0)[None], rings[-1].mean(0)[None]])
    faces = []
    for i in range(n - 1):
        for j in range(sides):
            a, b = i * sides + j, i * sides + (j + 1) % sides
            faces += [[a, b + sides, b], [a, a + sides, b + sides]]
    first, last = n * sides, n * sides + 1
    for j in range(sides):
        faces += [[first, j, (j + 1) % sides], [last, (n - 1) * sides + (j + 1) % sides, (n - 1) * sides + j]]
    return vertices, np.array(faces, np.int64)


def frustum(centre, r_top, r_bottom, length):
    """A capped frustum along +Z (deeper): radius r_top at the inner (smaller Z) end."""
    angle = np.arange(SEGMENT_SIDES) * 2 * np.pi / SEGMENT_SIDES
    ring = np.stack([np.cos(angle), np.sin(angle), np.zeros_like(angle)], -1)
    ends = [np.asarray(centre) + ring * r + [0, 0, dz] for r, dz in ((r_top, -length / 2), (r_bottom, length / 2))]
    return capped_tube(np.stack(ends))


def ellipsoid(centre, radii):
    """A UV sphere scaled to radii, poles along Z."""
    theta = np.arange(1, SPHERE_RINGS) * np.pi / SPHERE_RINGS
    phi = np.arange(SPHERE_SEGMENTS) * 2 * np.pi / SPHERE_SEGMENTS
    t, p = np.meshgrid(theta, phi, indexing='ij')
    rings = np.stack([np.sin(t) * np.cos(p), np.sin(t) * np.sin(p), -np.cos(t)], -1)
    vertices, faces = capped_tube(rings)
    vertices[-2:] = [[0, 0, -1], [0, 0, 1]]
    return vertices * radii + centre, faces


def bezier_tube(p0, p1, p2, p3, radius):
    """A tube of radius round the cubic Bezier p0..p3, its rings carried along by parallel transport."""
    t = np.linspace(0, 1, FIBRE_SAMPLES)[:, None]
    curve = (1 - t) ** 3 * p0 + 3 * (1 - t) ** 2 * t * p1 + 3 * (1 - t) * t ** 2 * p2 + t ** 3 * p3
    tangent = np.gradient(curve, axis=0)
    tangent /= np.linalg.norm(tangent, axis=1, keepdims=True)
    normal = np.cross(tangent[0], [0.0, 0.0, 1.0] if abs(tangent[0][2]) < 0.9 else [1.0, 0.0, 0.0])
    normal /= np.linalg.norm(normal)
    angle = np.arange(FIBRE_SIDES) * 2 * np.pi / FIBRE_SIDES
    rings = []
    for i in range(FIBRE_SAMPLES):
        normal -= tangent[i] * normal.dot(tangent[i])
        normal /= np.linalg.norm(normal)
        binormal = np.cross(tangent[i], normal)
        rings.append(curve[i] + radius * (np.cos(angle)[:, None] * normal + np.sin(angle)[:, None] * binormal))
    return capped_tube(np.stack(rings))


def modelled_cone(pedicle_v, to_v2, oct_, placement):
    """build_v5.py's modelled cone for this pedicle, in the v2 frame (µm): Henle fibre, soma, inner
    segment (stalk to the ELM, myoid, ellipsoid), outer segment. Plus the numbers it was built from."""
    dims = placement['dims']
    xmin = pedicle_v[:, 0].min()
    cut = pedicle_v[pedicle_v[:, 0] < xmin + 3].mean(0)
    near = pedicle_v[(pedicle_v[:, 0] > xmin + 8) & (pedicle_v[:, 0] < xmin + 18)].mean(0)
    w0, w1 = to_v2(cut[None])[0], to_v2(near[None])[0]
    d = (w0 - w1) / np.linalg.norm(w0 - w1)
    dl = d[:2] / np.linalg.norm(d[:2])
    # This pedicle has no fibre stub of its own: the radius is the mean of the block's measured stubs.
    radius = float(np.mean([m['fibre_radius_um'] for m in placement['models']]))
    soma_xy = w0[:2] + dl * (np.hypot(*w0[:2]) - dims['soma_ecc_chain'])
    z_isos, z_rpe = float(oct_.depth(3, *soma_xy)), float(oct_.depth(4, *soma_xy))
    z_elm = z_isos - dims['is_len']
    soma_cz = z_elm - dims['soma_len'] / 2 - 1.0
    S = np.array([*soma_xy, 0.0])
    p0 = w0 - d
    p3 = np.array([*soma_xy, soma_cz - dims['soma_len'] / 2])
    h = np.linalg.norm(p3 - p0)
    dl3 = np.array([*dl, 0.0])
    fibre = bezier_tube(p0, p0 + d * 0.35 * h, p3 - dl3 * 0.25 * h - [0, 0, 15], p3, radius)
    soma = ellipsoid(S + [0, 0, soma_cz], [dims['soma_dia'] / 2, dims['soma_dia'] / 2, dims['soma_len'] / 2])
    myoid_len = dims['is_len'] - dims['ellipsoid_len']
    stalk_len = max(z_elm - soma_cz - dims['soma_len'] / 2, 0.2)
    inner = [frustum(S + [0, 0, z_elm - stalk_len / 2], 0.8, 0.8, stalk_len),
             frustum(S + [0, 0, z_elm + myoid_len / 2], dims['myoid_dia'] / 2, dims['myoid_dia'] / 2, myoid_len),
             # Widest at the myoid, narrowing to the outer segment (build_v5.py had the taper reversed).
             frustum(S + [0, 0, z_isos - dims['ellipsoid_len'] / 2], dims['ellipsoid_dia'] / 2, dims['os_dia'] / 2,
                     dims['ellipsoid_len'])]
    os_len = z_rpe - 0.5 - z_isos
    outer = frustum(S + [0, 0, z_isos + os_len / 2], dims['os_dia'] / 2, dims['os_dia'] / 2, os_len)
    numbers = dict(fibre_start_v2=w0.tolist(), fibre_heading_v2=d.tolist(), fibre_radius_um=radius,
                   soma_centre_v2=[*soma_xy.tolist(), soma_cz], z_elm=z_elm, z_isos=z_isos, z_rpe=z_rpe,
                   outer_segment_len_um=os_len, fibre_lateral_um=float(np.hypot(*(soma_xy - w0[:2]))))
    return {'coneFibre': fibre, 'coneSoma': soma, 'coneInnerSegment': merged(inner), 'coneOuterSegment': outer}, numbers


def merged(pieces):
    vertices, faces, base = [], [], 0
    for v, f in pieces:
        vertices.append(v)
        faces.append(f + base)
        base += len(v)
    return np.concatenate(vertices), np.concatenate(faces)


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
    parser.add_argument('--internals', required=True, help='as bakeGanglionCell.py')
    parser.add_argument('--dense', required=True, help='as bakeGanglionCell.py')
    parser.add_argument('--chain', required=True, help='the chain meshes (hfseg1_<type>_<id>_lod0.ply, µm) and synapses/')
    parser.add_argument('--placement', required=True, help='the v5 placement: ref_v5.json (block µm -> v2 frame µm)')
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
        surface_v, surface_f = solid_surface(*membrane_solid(vertices, faces, name))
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
        frame=('bakeGanglionCell.py\'s: HFseg1 volume axes (x toward the fovea is -x, y toward the vitreous is +y, z the '
               'section axis), origin the ganglion nucleus volume centroid; the same frame as ganglion-cell.glb'),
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
        modelledCone=dict(recipe='build_v5.py / prep_v5.py, with this pedicle; sizes from ref_v5.json dims',
                          dims=placement['dims'], **{k: (rounded(v, 3) if isinstance(v, list) else round(v, 3))
                                                     for k, v in cone_numbers.items()}),
        nucleus=dict(part='ganglionNucleus', what='the nuclear envelope, closed, wound outward',
                     volumeUm3=round(float(signed_volumes(nucleus_v, nucleus_f, np.zeros(len(nucleus_v), int)).sum()), 2),
                     bboxMinUm=rounded(nucleus_v.min(0), 3), bboxMaxUm=rounded(nucleus_v.max(0), 3)),
        provenance=dict(
            source='HFseg1 (Kim et al., 20250805, Human Foveal Retina, NeuroMaps); segmentation seg-export-250805',
            meshes='CloudVolume mesh.get(id, lod=0), µm; closed, smoothed and decimated as the ganglion membrane',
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
