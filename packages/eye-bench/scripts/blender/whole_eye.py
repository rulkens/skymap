"""Blender: a whole eye at true scale. Front = radial profiles of one OCT point cloud (measured);
back = literature shape (see SOURCES). 1 unit = 1 mm, corneal apex at the origin, +z out of the eye.
Exports <out>-shell.glb (the browser's model) first, then adds the render reference (eye_reference.py).
Optional last argument: export-only (geometry and the GLB only) or no-render (everything but the renders).

B=packages/eye-bench/scripts/blender W=data/raw/eye/rloct
Blender --background --factory-startup --python $B/whole_eye.py -- \
  $W/sample/de9804546cbe_007_point_cloud.npy $B/fit_de98.json $W/whole-eye-de98.blend $W/renders/whole_de98.png
"""
import json
import math
import os
import sys
import time
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

sys.path.insert(0, str(Path(__file__).resolve().parent))
import ambient_occlusion  # noqa: E402
import apply_bench_link  # noqa: E402
import ciliary_body  # noqa: E402
import eye_reference  # noqa: E402

cloud_path, fit_path, blend_path, png_path, *mode = sys.argv[sys.argv.index('--') + 1 :]
assert mode in ([], ['export-only'], ['no-render']), f'unknown mode {mode}'
EXPORT_ONLY = mode == ['export-only']  # the bench loop: geometry and -shell.glb only, no renders, no .blend
RENDER = not mode  # no-render: the .blend and the GLB, for a viewer that links the .blend's collections
fit = json.load(open(fit_path))

# SOURCES (tags as in the research notes: V read in source, S secondary, M memory)
RETINA_SEMI_AXIS_EQ = (11.40 + 11.18) / 2  # Atchison 2005 emmetropes, Rx / Ry mean [S]
RETINA_SEMI_AXIS_Z = 10.04  # Atchison 2005 [S]
RETINA_VERTEX_Z = -23.0  # internal length, Atchison 2004 emmetropes [S]
SCLERA_T = [(0, 0.94), (45, 0.65), (90, 0.42), (125, 0.43), (150, 0.50)]  # Vurgese 2012 [V], deg from back pole
INNER_COATS_T = [(0, 0.55), (125, 0.25), (150, 0.25)]  # retina + choroid [S/M]
LENS_THICKNESS = 3.69  # Kasthurirangan 2011, young, far [V]
LENS_DIAMETER = 9.03  # same [V]
LENS_POST_R, LENS_POST_Q = 5.66, 0.22 - 1  # same [V]; their k = Q + 1
LENS_ANT_R, LENS_ANT_Q = 11.65, 0.0  # Martinez-Enriquez 2017 [S]; asphericity unmeasured
LENS_EQUATOR_BEHIND_APEX = 1.61  # Martinez-Enriquez 2017 [S]
DISC_FOVEA_MM, DISC_DIAMETER = 4.76, 1.8  # Jonas 2015 [V], diameter derived

a = np.load(cloud_path, allow_pickle=False)
apex = np.array(fit['apex_scanner_frame_mm'])
pts = a[:, :3] - apex
lab = a[:, 3]


def radial_profile(label, step=0.15):
    """Median z per radius bin, from the horizontal wedge only (the lids cut the vertical)."""
    p = pts[lab == label]
    r = np.hypot(p[:, 0], p[:, 1])
    wedge = np.abs(p[:, 1]) < 0.5 * r + 0.3
    r, z = r[wedge], p[wedge, 2]
    out = []
    for lo in np.arange(0, r.max(), step):
        m = (r >= lo) & (r < lo + step)
        if m.sum() >= 8:
            out.append((float(np.median(r[m])), float(np.median(z[m]))))
    return np.array(out)


def lerp_table(table, x):
    xs, ys = zip(*table)
    return np.interp(x, xs, ys)


def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def smooth_apex(profile):
    """Replace the centre of a cornea profile by an even polynomial fitted to the 1-3 mm ring.

    The few central bins sit ~11 um proud of the surrounding surface (the scan's central
    reflection, and half-empty bins): a point at the apex that shows in every reflection.
    """
    r, z = profile[:, 0], profile[:, 1]
    ring = (r > 1.0) & (r < 3.0)
    coef = np.polyfit(r[ring] ** 2, z[ring], 2)
    fit = np.polyval(coef, r**2)
    w = smoothstep(0.9, 1.8, r)
    print(f'apex smoothing: centre moved by {1000 * (fit[0] - z[0]):.1f} um')
    # The first bin's median radius is ~0.1 mm, not 0: add the true pole so nothing extrapolates.
    return np.vstack([[0.0, coef[-1]], np.stack([r, fit * (1 - w) + z * w], 1)])


cornea_f = smooth_apex(radial_profile(3))
cornea_b = smooth_apex(radial_profile(2))
iris_f = radial_profile(4)
iris_b = radial_profile(5)
sclera = radial_profile(6)
# Past r = 9.5 only one side of the eye has points and the bins scatter: stop the measured band there.
sclera = sclera[(sclera[:, 0] > cornea_f[-1, 0]) & (sclera[:, 0] < 9.5)]
print('profile ends (r, z): cornea front', cornea_f[-1], 'back', cornea_b[-1], 'sclera', sclera[0], sclera[-1])
print('iris front', iris_f[0], iris_f[-1], 'back', iris_b[0], iris_b[-1])

# --- Outer shell, polar about a point on the axis: angle 0 = toward the cornea ---------------
CZ = RETINA_VERTEX_Z + RETINA_SEMI_AXIS_Z  # ellipsoid centre
sph_r = fit['sclera_sphere']['radius']
sph_z = fit['sclera_sphere']['centre_mm'][2]


def rho_sphere(al):
    d = sph_z - CZ  # sphere centre offset along the axis
    return d * np.cos(al) + np.sqrt(sph_r**2 - (d * np.sin(al)) ** 2)


def rho_retina(al):
    return 1 / np.sqrt((np.sin(al) / RETINA_SEMI_AXIS_EQ) ** 2 + (np.cos(al) / RETINA_SEMI_AXIS_Z) ** 2)


def from_back_deg(al):
    return 180 - np.degrees(al)


front_outer = np.vstack([cornea_f, sclera])
al_data = np.arctan2(front_outer[:, 0], front_outer[:, 1] - CZ)
rho_data = np.hypot(front_outer[:, 0], front_outer[:, 1] - CZ)
al_end = al_data[-1]
al = np.linspace(0, math.pi, 721)
measured = np.interp(al, al_data, rho_data)
back_outer = rho_retina(al) + lerp_table(INNER_COATS_T, from_back_deg(al)) + lerp_table(SCLERA_T, from_back_deg(al))
w_data = 1 - smoothstep(al_end - math.radians(6), al_end, al)
w_back = smoothstep(math.radians(60), math.radians(105), al)
# Past the measured band: the literature shell, shifted to meet the data's end, the shift fading out.
# (The sclera sphere fit is not used: it disagrees with the horizontal profile at the band's end.)
gap = rho_data[-1] - np.interp(al_end, al, back_outer)
tail = back_outer + gap * (1 - smoothstep(al_end, math.radians(110), al))
rho_outer = np.where(al <= al_end, measured, tail)
print('gap at the data end mm', gap)
outer = np.c_[rho_outer * np.sin(al), CZ + rho_outer * np.cos(al)]
limbus_al = math.atan2(cornea_f[-1, 0], cornea_f[-1, 1] - CZ)
print('outer length mm', -outer[-1, 1], 'equator diameter', 2 * outer[:, 0].max(), 'data ends at deg', math.degrees(al_end))

# --- Inner wall: retina where measured by MRI, wall offset in front, then the ciliary body (ciliary_body.py)
wall = lerp_table(INNER_COATS_T, from_back_deg(al)) + lerp_table(SCLERA_T, from_back_deg(al))
rho_inner = rho_outer - wall
inner = np.c_[rho_inner * np.sin(al), CZ + rho_inner * np.cos(al)]
root = np.array([iris_b[-1, 0], (iris_f[-1, 1] + iris_b[-1, 1]) / 2])
ORA_Z = -9.0  # ~6 mm behind the limbus along the wall [M]
keep = inner[:, 1] < ORA_Z
retina = inner[keep][::-1]  # back pole -> ora
ciliary = ciliary_body.base_profile(root, inner[keep])  # the processes' floor, ora -> root


# --- Lens -------------------------------------------------------------------------------------
def conic_sag(r, R, Q):
    return r * r / (R * (1 + np.sqrt(np.clip(1 - (1 + Q) * r * r / (R * R), 0, None))))


pupil_r = fit['pupil']['diameter_mean'] / 2
# The lens front touches the iris back at the pupil margin (measured), so its apex follows.
lens_apex_z = float(iris_b[0, 1] + conic_sag(pupil_r, LENS_ANT_R, LENS_ANT_Q))
eq_r, eq_z = LENS_DIAMETER / 2, lens_apex_z - LENS_EQUATOR_BEHIND_APEX
rb = 0.6 * eq_r


def bezier(p0, t0, p3, t3, n=24):
    """Cubic from p0 (unit tangent t0) to p3 (unit tangent t3): the lens's rounded equator."""
    k = 0.5 * np.linalg.norm(p3 - p0)
    p1, p2 = p0 + k * t0, p3 - k * t3
    t = np.linspace(0, 1, n)[:, None]
    return (1 - t) ** 3 * p0 + 3 * (1 - t) ** 2 * t * p1 + 3 * (1 - t) * t**2 * p2 + t**3 * p3


def lens_half(R, sign, apex_z):
    """Convex half from the apex (vertex radius R) to the equator (vertical tangent):
    z = h (1 - (1 - (r / r_eq)^2)^m), with m set by R. m = 0.5 is an ellipse. The measured
    conic constant is not honoured: a conic through the apex cannot also reach the equator."""
    h = abs(apex_z - eq_z)
    m = eq_r**2 / (2 * h * R)
    t = np.linspace(0, math.pi / 2, 64)
    r = eq_r * np.sin(t)
    # Exponent 2m at the apex (sets the vertex radius), easing to 1 (an ellipse) at the equator,
    # which rounds it; the equator's true rounding is unmeasured.
    e = 2 * m + (1 - 2 * m) * smoothstep(0.35, 1.0, t / (math.pi / 2))
    z = apex_z - sign * h * (1 - np.cos(t) ** e)
    return np.c_[r, z]


lens_front = lens_half(LENS_ANT_R, 1, lens_apex_z)
lens_back = lens_half(LENS_POST_R, -1, lens_apex_z - LENS_THICKNESS)
lens = np.vstack([lens_front, lens_back[::-1][1:]])
print('lens apex z', lens_apex_z, 'back pole z', lens_apex_z - LENS_THICKNESS)

def smoothed(profile, window=7):
    """Moving average of z along the profile: the bin-to-bin ripple is measurement noise."""
    pad = window // 2
    z = np.convolve(np.pad(profile[:, 1], pad, mode='edge'), np.ones(window) / window, mode='valid')
    return np.c_[profile[:, 0], z]


iris_f, iris_b = smoothed(iris_f), smoothed(iris_b)
iris = np.vstack([iris_f, iris_b[::-1]])  # closed loop: front (margin -> root), back (root -> margin)
IRIS_FRONT_LEN = float(np.hypot(*np.diff(iris_f, axis=0).T).sum())
json.dump({k: np.asarray(v).tolist() for k, v in dict(outer=outer, inner=inner, retina=retina, ciliary=ciliary, lens=lens, iris=iris, cornea_b=cornea_b).items()}, open(png_path + '.profiles.json', 'w'))
limbus_i = int(np.argmin(np.abs(al - limbus_al)))
# The outer shell is one surface in two pieces that share the limbus ring, a piece per material slot; it
# is built with the optic nerve (build_shell, below), as one tube.
SHELL_PIECES = (outer[: limbus_i + 1], outer[limbus_i:])
SHELL_MATERIALS = {'cornea front': (0.6, 0.8, 1.0, 0.3), 'sclera outer': (0.93, 0.9, 0.85, 1.0),
                   'optic nerve sheath': (0.9, 0.88, 0.82, 1.0), 'optic nerve': (0.95, 0.93, 0.85, 1.0)}
# name: (profile pieces, material colours, uv mode, closed loop, ring spacing factor)
PARTS = {
    'cornea back': ((cornea_b,), {'cornea back': (0.4, 0.6, 0.95, 0.3)}, 'azimuthal', False, 1.0),
    'iris': ((iris,), {'iris': (0.35, 0.45, 0.55, 1.0), 'iris back': (0.08, 0.05, 0.04, 1.0)}, 'polar', True, 0.45),
    'lens': ((lens,), {'lens': (1.0, 0.95, 0.7, 0.45)}, 'azimuthal', False, 1.0),
}
IRIS_TEXTURE_RADII = (2.00, 5.62)  # true radii the iris texture's rows span (iris_unwrap.py)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.unit_settings.scale_length = 0.001
scene.unit_settings.length_unit = 'MILLIMETERS'


def collection(name, parent=None):
    c = bpy.data.collections.new(name)
    (parent or scene.collection).children.link(c)
    return c


CAP_N = 6  # base cage: the pole cap is CAP_N x CAP_N quads, rings have 4 * CAP_N segments
SUBDIV_LEVELS = 3  # Catmull-Clark levels on top of the cage (each level doubles the segments)


def disc_grid(n):
    """An n x n quad grid mapped to the unit disc (relaxed inside, equal angles on its rim): the
    all-quad cap of a ring of 4n vertices. Returns the (n+1, n+1, 2) grid and, per ring position k
    (angle 2 pi k / 4n), the (i, j) of the rim vertex there."""
    segs = 4 * n
    rim = [None] * segs
    grid = np.zeros((n + 1, n + 1, 2))
    for i in range(n + 1):
        for j in range(n + 1):
            u, v = -1 + 2 * i / n, -1 + 2 * j / n
            rad = max(abs(u), abs(v))
            if rad == 0:
                phi = 0.0
            elif abs(u) >= abs(v):
                phi = (math.pi / 4) * (v / u) + (0 if u > 0 else math.pi)
            else:
                phi = math.pi / 2 - (math.pi / 4) * (u / v) + (0 if v > 0 else math.pi)
            # The rim is halfway between a square and a circle: on a true circle the grid's four
            # corner quads would open to 180 degrees and fold when the cage is fitted.
            squircle = 0.5 + 0.5 * math.sqrt(0.5) / max(abs(math.cos(phi)), abs(math.sin(phi)))
            grid[i, j] = rad * squircle * math.cos(phi), rad * squircle * math.sin(phi)
            if rad == 1:
                rim[round(phi / (2 * math.pi) * segs) % segs] = (i, j)
    for _ in range(400):
        grid[1:-1, 1:-1] = (grid[:-2, 1:-1] + grid[2:, 1:-1] + grid[1:-1, :-2] + grid[1:-1, 2:]) / 4
    return grid, rim


def grid_faces(n, index):
    """The n x n cap's quads, index(i, j) giving each grid vertex's mesh index."""
    return [(index(i, j), index(i + 1, j), index(i + 1, j + 1), index(i, j + 1)) for i in range(n) for j in range(n)]


def quad_cap(prof, verts, faces):
    """All-quad pole cap for a profile that starts on the axis (disc_grid), so no triangles meet at
    the pole. Returns the rim's vertex indices by ring position, and the profile left beyond the cap."""
    n = CAP_N
    r = prof[:, 0]
    falls = np.nonzero(np.diff(r) <= 0)[0]
    mono = prof[: (falls[0] + 1 if len(falls) else len(prof))]
    r_cap = 0.35 * mono[-1, 0]
    base = len(verts)
    grid, rim = disc_grid(n)
    ring = [base + i * (n + 1) + j for i, j in rim]
    for i in range(n + 1):
        for j in range(n + 1):
            x, y = grid[i, j] * r_cap
            z = float(np.interp(math.hypot(x, y), np.r_[0, mono[:, 0]], np.r_[mono[0, 1], mono[:, 1]]))
            verts.append((x, y, z))
    faces += grid_faces(n, lambda i, j: base + i * (n + 1) + j)
    first_beyond = int(np.argmax(r > r_cap * 1.03))
    return ring, prof[first_beyond:]


def resampled(line, segs, factor, closed):
    """Points along the profile spaced like the ring segments around them (near-square quads)."""
    if closed:
        line = np.vstack([line, line[:1]])
    along = np.r_[0, np.cumsum(np.hypot(*np.diff(line, axis=0).T))]
    at, picks = 0.0, []
    while at < along[-1]:
        picks.append(at)
        at += factor * float(np.clip(2 * math.pi * np.interp(at, along, line[:, 0]) / segs, 0.25, 2.5))
    if closed:
        picks = np.linspace(0, along[-1], len(picks), endpoint=False)  # even, no short last step
    else:
        picks.append(along[-1])
    picks = np.asarray(picks)
    return np.c_[np.interp(picks, along, line[:, 0]), np.interp(picks, along, line[:, 1])], picks


def fit_cage_to_surface(obj, targets, movable=None):
    """Catmull-Clark pulls the smooth surface inside its cage. Move the cage until the subdivided
    surface passes through the target points (the measured profile): a fixed-point iteration.
    movable: the vertices allowed to move (default all); the rest keep their cage positions."""
    mesh = obj.data
    n = len(mesh.vertices)
    if movable is None:
        cage = targets.copy()
        movable = np.ones(n, bool)
    else:
        cage = np.array([v.co for v in mesh.vertices])
        cage[movable] = targets[movable]
    worst = 0.0
    for _ in range(8):
        mesh.vertices.foreach_set('co', cage.ravel())
        mesh.update()
        depsgraph = bpy.context.evaluated_depsgraph_get()
        depsgraph.update()
        evaluated = obj.evaluated_get(depsgraph)
        dense = evaluated.to_mesh()
        limit = np.zeros(len(dense.vertices) * 3)
        dense.vertices.foreach_get('co', limit)
        evaluated.to_mesh_clear()
        limit = limit.reshape(-1, 3)[:n]  # the subdivided mesh lists the cage's own vertices first
        miss = (targets - limit)[movable]
        worst = float(np.abs(miss).max())
        cage[movable] += miss
    return worst


def profile_fraction(co, piece):
    """Per vertex, the arc-length fraction along the profile of its nearest profile point (the
    azimuthal UVs' radius)."""
    prof = np.asarray(piece, dtype=float)
    seg_len = np.r_[0, np.cumsum(np.hypot(*np.diff(prof, axis=0).T))]
    rad = np.hypot(co[:, 0], co[:, 1])
    nearest = np.argmin((rad[:, None] - prof[None, :, 0]) ** 2 + (co[:, 2][:, None] - prof[None, :, 1]) ** 2, axis=1)
    return seg_len[nearest] / seg_len[-1]


def build(name, part, half, coll):
    pieces, materials, uv_mode, closed, factor = part
    segs = 4 * CAP_N
    verts, faces, face_mat = [], [], []
    mids = [np.asarray(piece, dtype=float) for piece in pieces]
    ring_start = ring_end = None
    if not closed and mids[0][0, 0] < 0.3:
        ring_start, mids[0] = quad_cap(mids[0], verts, faces)
    face_mat += [0] * len(faces)
    if not closed and mids[-1][-1, 0] < 0.3:
        ring_end, rest = quad_cap(mids[-1][::-1], verts, faces)
        mids[-1] = rest[::-1]
    face_mat += [len(pieces) - 1] * (len(faces) - len(face_mat))
    # Each piece is resampled on its own; a piece starts on the ring its predecessor ended on, so that
    # ring is made once and the faces on either side of it differ only in material.
    mid, along, ring_piece = np.empty((0, 2)), np.empty(0), []
    for n, piece in enumerate(mids):
        sampled, at = resampled(piece, segs, factor, closed)
        if n:
            sampled, at = sampled[1:], at[1:]
        mid, along = np.vstack([mid, sampled]), np.r_[along, at]
        ring_piece += [n] * len(sampled)
    if ring_start:
        mid, along, ring_piece = mid[1:], along[1:], ring_piece[1:]
    if ring_end:
        mid, along, ring_piece = mid[:-1], along[:-1], ring_piece[:-1]
    rings = [ring_start] if ring_start else []
    ring_along = [None] if ring_start else []
    piece_of_ring = [0] if ring_start else []
    for (r, z), s_at, n in zip(mid, along, ring_piece):
        base = len(verts)
        verts += [(r * math.cos(2 * math.pi * k / segs), r * math.sin(2 * math.pi * k / segs), z) for k in range(segs)]
        rings.append(list(range(base, base + segs)))
        ring_along.append(float(s_at))
        piece_of_ring.append(n)
    if ring_end:
        rings.append(ring_end)
        ring_along.append(None)
        piece_of_ring.append(len(pieces) - 1)
    pairs = list(zip(range(len(rings)), range(1, len(rings))))
    if closed:
        pairs.append((len(rings) - 1, 0))
    for i_lo, i_hi in pairs:
        lo, hi = rings[i_lo], rings[i_hi]
        faces += [(lo[k], lo[(k + 1) % segs], hi[(k + 1) % segs], hi[k]) for k in range(segs)]
        # Iris: faces on the front part of the loop take material 0, the pigmented back takes 1.
        back = name.startswith('iris') and (ring_along[i_lo] or 0) >= IRIS_FRONT_LEN - 1e-6
        face_mat += [1 if back else piece_of_ring[i_hi]] * segs
    if half:  # keep the nasal half, x >= 0; grid rows and ring edges lie on x = 0, so the cut is clean
        keep = [i for i, f in enumerate(faces) if sum(verts[v][0] for v in f) / 4 > 1e-6]
        faces, face_mat = [faces[i] for i in keep], [face_mat[i] for i in keep]
        used = sorted({v for f in faces for v in f})
        remap = {v: i for i, v in enumerate(used)}
        verts = [verts[v] for v in used]
        faces = [tuple(remap[v] for v in f) for f in faces]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    co = np.array(verts)

    # UVs. azimuthal: the surface flattened around its pole (no seam, no pinch), for parts with a
    # pole cap. polar: u = angle, v = position along the profile (iris: v = radius in the
    # texture's span), written per face corner so the angle seam does not crack the mesh.
    rad, ang = np.hypot(co[:, 0], co[:, 1]), np.arctan2(co[:, 1], co[:, 0]) % (2 * math.pi)
    # One s per piece: the limbus ring is s = 1 for the cornea's faces and s = 0 for the sclera's, as
    # when they were two meshes (their texture discs both start at their own pole or rim).
    s_by_piece = [profile_fraction(co, piece) for piece in pieces]
    uv_layer = mesh.uv_layers.new(name='UVMap')
    for poly, m in zip(mesh.polygons, face_mat):
        s_norm = s_by_piece[m if len(pieces) > 1 else 0]
        us = ang[list(poly.vertices)] / (2 * math.pi)
        wraps = us.max() - us.min() > 0.5
        for loop_index, v, u in zip(poly.loop_indices, poly.vertices, us):
            if uv_mode == 'azimuthal':
                s_at = s_norm[v]
                uv_layer.data[loop_index].uv = (0.5 + 0.5 * s_at * math.cos(ang[v]), 0.5 + 0.5 * s_at * math.sin(ang[v]))
            else:
                if wraps and u < 0.5:
                    u += 1
                if name.startswith('iris'):
                    v_tex = (rad[v] - IRIS_TEXTURE_RADII[0]) / (IRIS_TEXTURE_RADII[1] - IRIS_TEXTURE_RADII[0])
                else:
                    v_tex = s_norm[v]
                uv_layer.data[loop_index].uv = (u, v_tex)
    for poly, m in zip(mesh.polygons, face_mat):
        poly.use_smooth = True
        poly.material_index = m
    add_slots(mesh, materials)
    return cage_object(mesh, coll, co)


def add_slots(mesh, materials):
    for slot, colour in materials.items():
        mat = bpy.data.materials.get(slot) or bpy.data.materials.new(slot)
        mat.diffuse_color = colour
        mesh.materials.append(mat)


def cage_object(mesh, coll, targets, fit=True):
    """The cage as a Subdivision-surfaced object whose smooth surface passes through targets."""
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(mesh.name, mesh)
    coll.objects.link(obj)
    sub = obj.modifiers.new('Subdivision', 'SUBSURF')
    sub.levels = sub.render_levels = SUBDIV_LEVELS
    miss = fit_cage_to_surface(obj, targets) if fit else 0.0
    non_quads = sum(1 for poly in mesh.polygons if len(poly.vertices) != 4)
    fitted = f', surface misses the profile by {miss * 1000:.1f} um at most' if fit else ''
    print(f'mesh {mesh.name}: cage {len(mesh.polygons)} faces, {non_quads} non-quads{fitted}')
    return obj


whole = collection('whole eye')
section = collection('section (half)')
# By anatomy, the section's the same: group -> (whole's collection, section's)
GROUPS = {g: (collection(g, whole), collection(g + ' ·half', section)) for g in ('globe', 'anterior', 'retina', 'muscles')}
for name, part in PARTS.items():
    build(name, part, False, GROUPS['anterior'][0])
    build(name + ' ·half', part, True, GROUPS['anterior'][1])
ciliary_body.build(ciliary, *GROUPS['anterior'], (eq_r, eq_z))

# --- Back of the globe: optic nerve, disc cup, extraocular muscles ------------------------------
# No open scan of the back of a globe exists. Eye frame, right eye: +x nasal, +y up, +z out. The sclera
# and the nerve are one tube (build_shell), the retina and the disc's cup another (build_retina); muscles
# are their own cages, laid on what lies below them, along a real orbit's measured centre lines.
DISC_PSI_DEG, DISC_PHI_DEG = 24.24, 5.73  # the retina map's disc (retina_disc.json, buildRetinaMap.py)
DISC_MAP_DIAMETER = 2.08  # same
CUP_DISC_RATIO, CUP_DEPTH = 0.3, 0.3  # healthy disc [S]; cup depth [M]
SHEATH_RADIUS = [(0.0, 2.7), (3.0, 2.55), (8.0, 2.2), (30.0, 1.75)]  # ONSD 5.10 at 3 mm, 4.37 at 8 mm (MRI) [S]; ~3.5 at the apex (BodyParts3D)
SHEATH_FOOT = 3.4  # the dura's flare into the sclera [M]
NERVE_S_BOW = 1.5  # sideways sag of the slack nerve [M]; more swings it into the lateral rectus at the apex
GLOBE_CENTRE = np.array([0.0, 0.0, -12.25])  # eye_reference.EYE_CENTRE_MM
MUSCLE_CLEARANCE = 0.05  # gap left under a muscle where it lies on the globe or another muscle
MUSCLE_MAX_LIFT = 3.0  # over a crossing belly at most; beyond this an overlap is the path's to fix
# The muscles' paths, widths and thicknesses: BodyParts3D 4.0's right-eye muscles (one adult male; CC BY-SA
# 2.1 JP) measured into centre lines (data/raw/eye/reference/, git-ignored; reference only, no geometry
# copied), scaled from its globe to this one. Rectus insertions move back to the spiral of Tillaux.
REFERENCE = json.load(open(Path(__file__).resolve().parents[4] / 'data/raw/eye/reference/muscle-measurements.json'))
GLOBE_RADIUS = (outer[:, 0].max() - outer[-1, 1] / 2) / 2  # mean of the equator radius and the half length
REF_SCALE = GLOBE_RADIUS / REFERENCE['globe']['radius_mm']


def from_reference(points):
    return GLOBE_CENTRE + REF_SCALE * np.asarray(points, float)


# (reference key, insertion from the limbus, tendon length): Volkmann/Fink tables via EntoKey and EyeWiki [S]
RECTI = {
    'medial rectus': ('medial_rectus', 5.5, 3.7),
    'inferior rectus': ('inferior_rectus', 6.5, 5.5),
    'superior rectus': ('superior_rectus', 7.7, 5.8),
    'lateral rectus': ('lateral_rectus', 6.9, 8.8),
}
SO_DIRECT_TENDON = 10.0  # the superior oblique turns tendon this far before the trochlea [S]
IO_TENDON = 1.5  # [S]
IO_INSERTION_WIDTH = 9.4  # dimensions.md [S]
IO_BELLY_RISE = 5.0  # the short tendon thickens into the belly over this far [M]
TENDON_EDGE = 0.6  # the insertion thins to nothing over this length, into the sclera [M]
TENDON_BAND = 0.45  # thickness cap of a flat tendon band lying on the globe (BodyParts3D's are ~2 mm) [M]
RECTUS_ORIGINS = np.array([from_reference(REFERENCE['muscles'][key]['centreline_origin_to_insertion_eye_frame_mm'][0]) for key, _, _ in RECTI.values()])
ORBIT_APEX = RECTUS_ORIGINS.mean(axis=0)  # the annulus of Zinn: the recti arise round it, the nerve runs through
ANNULUS_RADIUS, ANNULUS_TUBE = float(np.linalg.norm(RECTUS_ORIGINS - ORBIT_APEX, axis=1).mean()), 0.35
NERVE_REFERENCE = from_reference(REFERENCE['optic_nerve']['centreline_globe_end_to_apex_eye_frame_mm'])
_near = int(np.argmin(np.linalg.norm(NERVE_REFERENCE - ORBIT_APEX, axis=1)))
CANAL_DIRECTION = NERVE_REFERENCE[min(_near + 1, len(NERVE_REFERENCE) - 1)] - NERVE_REFERENCE[max(_near - 1, 0)]
MUSCLE_COLOURS = {'extraocular muscle': (0.45, 0.08, 0.07, 1.0), 'extraocular tendon': (0.85, 0.82, 0.74, 1.0)}

CZ_V = np.array([0.0, 0.0, CZ])


def unit(v):
    return np.asarray(v, float) / np.linalg.norm(v)


def polar_surface(rho):
    """The surface rho(polar angle from +z about CZ) as a function of any point's direction."""
    def at(p):
        d = unit(np.asarray(p, float) - CZ_V)
        return CZ_V + float(np.interp(math.acos(np.clip(d[2], -1, 1)), al, rho)) * d
    return at


shell_at, retina_at = polar_surface(rho_outer), polar_surface(rho_inner)


def surface_normal(at, p):
    d = unit(np.asarray(p, float) - CZ_V)
    t1 = unit(np.cross(d, [0.3, 0.9, 0.1]))
    t2 = np.cross(d, t1)
    e = 1e-3
    n = unit(np.cross(at(CZ_V + d + e * t1) - at(CZ_V + d - e * t1), at(CZ_V + d + e * t2) - at(CZ_V + d - e * t2)))
    return n if n @ d > 0 else -n


def transported(frames_t, u0):
    """Rotation-minimising frames: u carried along the tangents with no twist."""
    us = [unit(u0 - (u0 @ frames_t[0]) * frames_t[0])]
    for t in frames_t[1:]:
        us.append(unit(us[-1] - (us[-1] @ t) * t))
    return us


def limit_positions(obj):
    depsgraph = bpy.context.evaluated_depsgraph_get()
    depsgraph.update()
    dense = obj.evaluated_get(depsgraph).to_mesh()
    co = np.array([v.co for v in dense.vertices])
    obj.evaluated_get(depsgraph).to_mesh_clear()
    return co


def radius_at(table, s):
    return float(np.interp(s, *zip(*table)))


# The disc: centre and wall normal where the retina map puts it; the nerve leaves straight through.
psi, phi = math.radians(DISC_PSI_DEG), math.radians(DISC_PHI_DEG)
disc_dir = np.array([math.sin(psi) * math.cos(phi), math.sin(psi) * math.sin(phi), -math.cos(psi)])
disc_centre = retina_at(CZ_V + disc_dir)
disc_normal = surface_normal(retina_at, disc_centre)  # outward, into the wall
exit_centre = shell_at(CZ_V + disc_dir)
exit_normal = surface_normal(shell_at, exit_centre)


def bezier_point(p0, p1, p2, p3, t):
    t = np.asarray(t)[:, None]
    return (1 - t) ** 3 * p0 + 3 * (1 - t) ** 2 * t * p1 + 3 * (1 - t) * t**2 * p2 + t**3 * p3


def nerve_path():
    """Exit -> canal: a cubic leaving along the wall normal, plus a sideways S (the nerve is slack)."""
    t = np.linspace(0, 1, 801)
    chord = ORBIT_APEX - exit_centre
    reach = np.linalg.norm(chord) / 3
    base = bezier_point(exit_centre, exit_centre + reach * exit_normal, ORBIT_APEX - reach * unit(CANAL_DIRECTION), ORBIT_APEX, t)
    side = unit(np.cross(chord, [0, 1, 0]) + np.cross(chord, [1, 0, 0]) * 0.5)
    path = base + NERVE_S_BOW * np.sin(2 * math.pi * t)[:, None] * np.sin(math.pi * t)[:, None] * side
    along = np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]
    return path, along


nerve_line, nerve_along = nerve_path()
NERVE_LENGTH = float(nerve_along[-1])
print(f'optic nerve: exit {np.round(exit_centre, 3)}, intraorbital length {NERVE_LENGTH:.1f} mm (straight {np.linalg.norm(ORBIT_APEX - exit_centre):.1f})')


def along_nerve(s):
    i = np.clip(np.searchsorted(nerve_along, s), 1, len(nerve_along) - 1)
    p = np.array([np.interp(s, nerve_along, nerve_line[:, k]) for k in range(3)])
    return p, unit(nerve_line[i] - nerve_line[i - 1])


# --- The sclera and the nerve as one tube, the retina and the disc's cup as another -------------------
# Every ring has SEGS vertices. To the ora the rings are circles about the optical axis; behind it each is a
# circle in direction space about CZ whose centre turns from -z to the disc while it shrinks round it, each
# vertex put on the measured surface along its direction: the surface stays the profile's, only the
# parametrisation changes. The retina's rings are the shell's, one wall deeper.
SEGS = 4 * CAP_N
THETA = 2 * math.pi * np.arange(SEGS) / SEGS
# Ring spacing / segment width, wide rings and rings shrinking fast round the disc, nerve and cup: under 1,
# so neighbouring quads differ in area by about 1.5x at most (tuned on the build's quad checks).
RING_ASPECT_WIDE, RING_ASPECT = 0.85, 0.75
SLIDE_EASE = (0.3, 0.5)  # fractions of the slide (in ring radius) eased in behind the ora, and out before the foot
TUBE_GROWTH = 0.25  # down the nerve and into the cup, a ring spacing grows by at most this fraction per ring
TUBE_ASPECT_MAX = 2.0  # nerve quads at most this much longer than wide on its axis (its bends stretch one side)
NERVE_CORE = 0.7  # the nerve's cut inside its sheath, a fraction of the end ring's radius
FILLET_REACH = 1.0  # the sclera's cage is left unfitted this far round the nerve's foot
CUP_ROOT = 1.75  # where the disc's raised rim leaves the retina's surface, from the disc centre [M]
SLIDE_AXIS = unit(np.cross([0.0, 0.0, -1.0], disc_dir))


def even_stations(lo, hi, spacing):
    """lo .. hi, both kept, in steps of about spacing(x): the step count rounds, the steps follow spacing."""
    x = np.linspace(lo, hi, 4001)
    step = spacing(x)
    tau = np.r_[0, np.cumsum(np.diff(x) * 2 / (step[1:] + step[:-1]))]
    return np.interp(np.linspace(0, tau[-1], max(1, round(tau[-1])) + 1), tau, x)


def rotation(axis, angle):
    k = np.array([[0, -axis[2], axis[1]], [axis[2], 0, -axis[0]], [-axis[1], axis[0], 0]])
    return np.eye(3) + math.sin(angle) * k + (1 - math.cos(angle)) * k @ k


def on_surface(rho, dirs):
    """Points of the polar surface rho (about CZ) along unit directions."""
    return CZ_V + np.interp(np.arccos(np.clip(dirs[:, 2], -1, 1)), al, rho)[:, None] * dirs


ora_i = int(np.argmax(keep))  # the retina's front edge, its profile's last point
RHO_ORA, RHO_LIMBUS = math.pi - al[ora_i], math.pi - al[limbus_i]  # ring radii about -z
RHO_FOOT = math.atan(SHEATH_FOOT / np.linalg.norm(exit_centre - CZ_V))
# How far a ring's centre has turned toward the disc, over x = 0 (ora) .. 1 (foot) in ring radius: at
# a steady speed between eased ends, so a ring's nasal and temporal spacings, (1 -+ k) of their mean
# with k = psi * d(turned) / d(rho), change gradually.
_x = np.linspace(0, 1, 1001)
_speed = smoothstep(0, SLIDE_EASE[0], _x) * (1 - smoothstep(1 - SLIDE_EASE[1], 1, _x))
_turned = np.r_[0, np.cumsum((_speed[1:] + _speed[:-1]) / 2 * np.diff(_x))]


def slide(ring_rho):
    """(fraction turned, k) for rings of angular radius ring_rho."""
    x = (RHO_ORA - ring_rho) / (RHO_ORA - RHO_FOOT)
    return np.interp(x, _x, _turned / _turned[-1]), psi * np.interp(x, _x, _speed) / (_turned[-1] * (RHO_ORA - RHO_FOOT))


def angular_spacing(ring_rho):
    """Ring spacing in direction space: RING_ASPECT_WIDE segment widths past 70 deg, RING_ASPECT inside
    30, divided by sqrt(1 - k^2) so the nasal and temporal quads are off square by one factor."""
    aspect = np.interp(ring_rho, (math.radians(30), math.radians(70)), (RING_ASPECT, RING_ASPECT_WIDE))
    return aspect / np.sqrt(1 - slide(ring_rho)[1] ** 2) * 2 * np.pi * np.sin(ring_rho) / SEGS


# Ring radii, the limbus (the cornea's last ring) left out: axis rings to the ora, then sliding rings to
# the nerve's foot (both walls; the retina's rings go on into the cup).
RINGS_FRONT = even_stations(RHO_ORA, RHO_LIMBUS, angular_spacing)[::-1][1:]
RINGS_SLIDE = even_stations(RHO_FOOT, RHO_ORA, angular_spacing)[::-1][1:]


def direction_ring(ring_rho):
    """SEGS unit directions: the circle of angular radius ring_rho about -z (vertex k at THETA[k] from +x,
    as on the axis rings), turned toward the disc; and that turn, whose columns are the ring's frame."""
    rot = rotation(SLIDE_AXIS, float(slide(ring_rho)[0]) * psi)
    circle = np.c_[math.sin(ring_rho) * np.cos(THETA), math.sin(ring_rho) * np.sin(THETA), np.full(SEGS, -math.cos(ring_rho))]
    return circle @ rot.T, rot


def circle(centre, u, v, radius):
    """SEGS points round centre in the (u, v) plane, vertex k at THETA[k] from u toward v."""
    return centre + radius * (np.cos(THETA)[:, None] * u + np.sin(THETA)[:, None] * v)


def monotone_cubic(xs, ys, x):
    """Fritsch-Carlson: through the knots, no overshoot between them, flat at both ends."""
    h, d = np.diff(xs), np.diff(ys) / np.diff(xs)
    m = np.zeros(len(xs))
    for i in range(1, len(xs) - 1):
        if d[i - 1] * d[i] > 0:
            m[i] = 3 * (h[i - 1] + h[i]) / ((2 * h[i] + h[i - 1]) / d[i - 1] + (h[i] + 2 * h[i - 1]) / d[i])
    i = np.clip(np.searchsorted(xs, x) - 1, 0, len(h) - 1)
    t = (x - xs[i]) / h[i]
    return (ys[i] * (2 * t**3 - 3 * t**2 + 1) + h[i] * m[i] * (t**3 - 2 * t**2 + t)
            + ys[i + 1] * (3 * t**2 - 2 * t**3) + h[i] * m[i + 1] * (t**3 - t**2))


def nerve_stations():
    """From the foot's corner to the apex: spacing growing from the foot's and shrinking into the cut end by
    TUBE_GROWTH per ring, at most TUBE_ASPECT_MAX segment widths."""
    s0, end_step = 0.4, 0.35
    def width(s):
        return 2 * np.pi * np.interp(s, *zip(*SHEATH_RADIUS)) / SEGS
    def spacing(s):
        return np.minimum.reduce([TUBE_ASPECT_MAX * width(s), RING_ASPECT * width(s0) + TUBE_GROWTH * (s - s0),
                                  end_step + TUBE_GROWTH * (NERVE_LENGTH - s)])
    return even_stations(s0, NERVE_LENGTH, spacing)


def cup_stations(r_start):
    """Radii from the disc centre and depths into the wall of the rings from r_start (left out: the
    retina's last sliding ring) to the cup's floor: a monotone cubic, flat on the retina to the root, then
    through the disc's raised rim, the cup's wall and its flat floor."""
    rim_r, cup_r = DISC_MAP_DIAMETER / 2, CUP_DISC_RATIO * DISC_MAP_DIAMETER / 2
    knots_r = np.array([0, 0.6 * cup_r, cup_r, 0.5 * (rim_r + cup_r), rim_r, CUP_ROOT, r_start])
    knots_depth = np.array([CUP_DEPTH, CUP_DEPTH, 0.75 * CUP_DEPTH, -0.03, -0.05, 0, 0])
    r = np.linspace(r_start, 0.6 * cup_r, 2001)
    depth = monotone_cubic(knots_r, knots_depth, r)
    arc = np.r_[0, np.cumsum(np.hypot(np.diff(r), np.diff(depth)))]
    at = even_stations(0, arc[-1], lambda a: RING_ASPECT * 2 * np.pi * np.interp(a, arc, r) / SEGS)[1:]
    return np.interp(at, arc, r), np.interp(at, arc, depth)


class Rings:
    """A tube's cage, ring by ring (each SEGS vertices), then capped by a CAP_N x CAP_N quad grid."""
    def __init__(self):
        self.verts, self.rings, self.mats, self.faces, self.face_mat = [], [], [], [], []

    def add(self, points, mat):
        """Append a ring; mat for the quads between it and the ring before."""
        if self.rings:
            lo, hi = self.rings[-1], range(len(self.verts), len(self.verts) + SEGS)
            self.faces += [(lo[k], lo[(k + 1) % SEGS], hi[(k + 1) % SEGS], hi[k]) for k in range(SEGS)]
            self.face_mat += [mat] * SEGS
        self.rings.append(list(range(len(self.verts), len(self.verts) + SEGS)))
        self.verts += np.asarray(points).tolist()

    def cap(self, centre, u, v, radius, place, rim_mat, mat):
        """Close the tube: a ring on the grid's own rim (halfway to a square, so the grid's corner quads do
        not open flat), then the grid; each point place(centre + radius * grid point), x along u, y along v."""
        grid, rim = disc_grid(CAP_N)
        self.add([place(centre + radius * (grid[ij][0] * u + grid[ij][1] * v)) for ij in rim], rim_mat)
        index = {ij: self.rings[-1][k] for k, ij in enumerate(rim)}
        for i in range(1, CAP_N):
            for j in range(1, CAP_N):
                index[i, j] = len(self.verts)
                self.verts.append(list(place(centre + radius * (grid[i, j, 0] * u + grid[i, j, 1] * v))))
        quads = grid_faces(CAP_N, lambda i, j: index[i, j])
        self.faces += quads
        self.face_mat += [mat] * len(quads)


def write_azimuthal_uvs(mesh, co, face_piece, pieces):
    """build()'s azimuthal UVs: per face, s along its profile piece; a function of position only."""
    ang = np.arctan2(co[:, 1], co[:, 0])
    s = [profile_fraction(co, piece) for piece in pieces]
    uv = mesh.uv_layers.new(name='UVMap')
    for poly, p in zip(mesh.polygons, face_piece):
        for loop_index, v in zip(poly.loop_indices, poly.vertices):
            uv.data[loop_index].uv = (0.5 + 0.5 * s[p][v] * math.cos(ang[v]), 0.5 + 0.5 * s[p][v] * math.sin(ang[v]))


def section_half(obj, coll):
    """The nasal half (x >= 0) for the section: rings that slide toward the disc meet the x = 0 plane off
    the cage's edges, so this cuts the subdivided surface itself at the plane."""
    mesh = bpy.data.meshes.new_from_object(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    mesh.name = obj.name + ' ·half'
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0), plane_no=(1, 0, 0), clear_inner=True)
    bm.to_mesh(mesh)
    bm.free()
    coll.objects.link(bpy.data.objects.new(mesh.name, mesh))


def finish_tube(name, tube, materials, pieces, face_piece, fitted, group):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(tube.verts, [], tube.faces)
    mesh.update()
    co = np.array(tube.verts)
    write_azimuthal_uvs(mesh, co, face_piece, pieces)
    for poly, m in zip(mesh.polygons, tube.face_mat):
        poly.use_smooth, poly.material_index = True, m
    add_slots(mesh, materials)
    obj = cage_object(mesh, GROUPS[group][0], co, fit=False)
    miss = fit_cage_to_surface(obj, co, fitted)
    print(f'{name}: {len(tube.rings)} rings of {SEGS}, surface misses its targets by {miss * 1000:.1f} um at most')
    section_half(obj, GROUPS[group][1])
    return obj


NERVE_RINGS_ON_GLOBE = 6  # sliding rings kept round the foot, out to ~8 mm: past the long posterior ciliary arteries' entries


def write_nerve_rings(tube, first_nerve_ring, stations, surface):
    """<blend>-nerve.json: the rings round the foot and down the nerve (vertex k at THETA[k] in each), on the
    subdivided surface the GLB carries (`surface`: the cage's vertices there; the foot's cage is unfitted),
    for growScleraVessels.py, which maps the sheath and the vessels at its foot from them."""
    rings = [surface[r].round(4).tolist() for r in tube.rings[first_nerve_ring - NERVE_RINGS_ON_GLOBE : first_nerve_ring + len(stations)]]
    json.dump(dict(eye_centre_mm=GLOBE_CENTRE.tolist(), exit_centre_mm=exit_centre.tolist(), exit_normal=exit_normal.tolist(),
                   globe_rings=NERVE_RINGS_ON_GLOBE, nerve_stations_mm=np.round(stations, 4).tolist(), rings_mm=rings),
              open(blend_path.replace('.blend', '-nerve.json'), 'w'))


def build_shell():
    """Cornea cap, axis rings to the ora, rings sliding onto the nerve's foot, the nerve, its cut end."""
    tube = Rings()
    rim, rest = quad_cap(SHELL_PIECES[0], tube.verts, tube.faces)
    tube.face_mat += [0] * len(tube.faces)
    tube.rings.append(rim)
    for r, z in resampled(rest, SEGS, 1.0, False)[0][1:]:  # build()'s cornea rings, the limbus last
        tube.add(np.c_[r * np.cos(THETA), r * np.sin(THETA), np.full(SEGS, z)], 0)
    for ring_rho in np.r_[RINGS_FRONT, RINGS_SLIDE]:
        dirs, rot = direction_ring(ring_rho)
        tube.add(on_surface(rho_outer, dirs), 1)
    u = unit(rot[:, 0] - (rot[:, 0] @ exit_normal) * exit_normal)  # the foot's frame, carried down the nerve
    stations = nerve_stations()
    frames = [along_nerve(s) for s in stations]
    first_nerve_ring = len(tube.rings)
    for (c, t), u, s in zip(frames, transported([exit_normal] + [t for _, t in frames], u)[1:], stations):
        tube.add(circle(c, u, np.cross(u, t), radius_at(SHEATH_RADIUS, s)), 2)
    v = np.cross(u, t)
    tube.cap(c, u, v, NERVE_CORE * radius_at(SHEATH_RADIUS, stations[-1]), lambda p: p, 2, 3)
    # The foot is a corner between the sclera's rings and the nerve's: fitting through it makes the surface
    # ring like a plucked string. Unfitted, the dense cage there is its own soft fillet (the nerve's too).
    fitted = (np.arange(len(tube.verts)) < tube.rings[first_nerve_ring][0]) & (np.linalg.norm(np.array(tube.verts) - exit_centre, axis=1) > SHEATH_FOOT + FILLET_REACH)
    piece = [0 if m == 0 else 1 for m in tube.face_mat]
    obj = finish_tube('outer shell', tube, SHELL_MATERIALS, SHELL_PIECES, piece, fitted, 'globe')
    write_nerve_rings(tube, first_nerve_ring, stations, limit_positions(obj))  # the subdivided mesh lists the cage's vertices first
    return obj


def build_retina():
    """The ora's ring, the shell's sliding rings one wall deeper, then on into the disc's cup."""
    tube = Rings()
    for ring_rho in np.r_[RHO_ORA, RINGS_SLIDE]:
        dirs, rot = direction_ring(ring_rho)
        tube.add(on_surface(rho_inner, dirs), 0)
    # The cup's rings go on round the same axis (disc_dir, 2-3 deg off the wall's normal: a few um at the
    # cup's 0.3 mm depth), so a circle about disc_centre in the frame (u, v) is again a direction-space ring.
    u, v = rot[:, 0], rot[:, 1]
    for r, depth in zip(*cup_stations(np.linalg.norm(disc_centre - CZ_V) * math.tan(RINGS_SLIDE[-1]))):
        tube.add([retina_at(p) + depth * disc_dir for p in circle(disc_centre, u, v, r)], 0)
    tube.cap(disc_centre, u, v, (1 - RING_ASPECT * 2 * math.pi / SEGS) * r, lambda p: retina_at(p) + CUP_DEPTH * disc_dir, 0, 0)
    return finish_tube('retina', tube, {'retina': (0.75, 0.25, 0.12, 1.0)}, (retina,), [0] * len(tube.faces), None, 'retina')


shell_obj = build_shell()
build_retina()


OUTER_ARC = np.r_[0, np.cumsum(np.hypot(*np.diff(outer, axis=0).T))]


def from_limbus(p):
    """Distance behind the limbus along the outer surface's meridian, of the surface point toward p."""
    return float(np.interp(math.acos(np.clip(unit(p - CZ_V)[2], -1, 1)), al, OUTER_ARC) - OUTER_ARC[limbus_i])


def reference_muscle(key, insertion_from_limbus=None, cut_mm=0.0):
    """Insertion -> origin: the reference centre line scaled to this globe, resampled every 0.25 mm and
    cut back to the published insertion (a rectus) or by cut_mm. Returns the line, its offset into the
    reference line, the reference's knots, and width and thickness as functions of the distance from
    the (new) insertion."""
    m = REFERENCE['muscles'][key]
    pts = from_reference(m['centreline_origin_to_insertion_eye_frame_mm'])[::-1]
    knots = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]
    fine = np.linspace(0, knots[-1], int(knots[-1] / 0.25) + 1)
    line = np.stack([np.interp(fine, knots, pts[:, k]) for k in range(3)], 1)
    start = int(np.argmax(fine >= cut_mm - 1e-9))
    if insertion_from_limbus is not None:
        behind = np.array([from_limbus(p) for p in line])
        start = int(np.argmax(behind >= insertion_from_limbus))
    line, trim = line[start:], fine[start]
    width = REF_SCALE * np.array(m['width_mm_along_centreline'])[::-1]
    thick = REF_SCALE * np.array(m['thickness_mm_along_centreline'])[::-1]
    return line, trim, knots, (lambda s: float(np.interp(s + trim, knots, width))), (lambda s: float(np.interp(s + trim, knots, thick)))


def contact_length(line, thick_at):
    """How far from the insertion the muscle's underside stays within 1 mm of the globe."""
    along = np.r_[0, np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]
    for p, s in zip(line, along):
        if np.linalg.norm(p - GLOBE_CENTRE) - 0.5 * thick_at(s) > np.linalg.norm(shell_at(p) - GLOBE_CENTRE) + 1.0:
            return float(s)
    return float(along[-1])


def thin_tendon(s, tendon):
    """A tendon's thickness: tapering into the sclera at the insertion, a flat band behind it."""
    return lerp(0.08, 0.3, s / TENDON_EDGE) + lerp(0, TENDON_BAND - 0.3, s / tendon)


def polyline_at(line, s):
    along = np.r_[0, np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]
    i = int(np.clip(np.searchsorted(along, s), 1, len(along) - 1))
    p = np.array([np.interp(s, along, line[:, k]) for k in range(3)])
    return p, unit(line[i] - line[i - 1]), along[-1]


def outermost(bvhs, direction):
    """Radius (from the globe centre) of the outermost surface met along this direction."""
    best = 0.0
    for tree in bvhs:
        hit = tree.ray_cast(Vector(GLOBE_CENTRE + 25 * direction), Vector(-direction), 25)
        if hit[0] is not None:
            best = max(best, 25 - hit[3])
    return best


# A muscle's cross-section: 8 cage vertices round a flat ribbon (across, up from its underside).
SECTION_ACROSS = np.array([1, 0.55, 0, -0.55, -1, -0.55, 0, 0.55]) / 2
SECTION_UP = np.array([0.5, 1, 1, 1, 0.5, 0, 0, 0])


def muscle_cage(line, contact, stations, profile, below, clear):
    """Rings of SECTION vertices along the line; on the arc of contact the underside is laid on the
    outermost surface below (globe or an earlier muscle) plus clear[station]; off it, the underside is
    only pushed out to that surface plus clear[station]. Ends closed by 2 x 2 grids."""
    b = None
    verts, faces, face_mat, rings = [], [], [], []
    for s, lift in zip(stations, clear):
        p, t, _ = polyline_at(line, s)
        on_globe = s <= contact + 1e-6
        b = surface_normal(shell_at, p) if on_globe or b is None else b
        b = unit(b - (b @ t) * t)
        across = np.cross(t, b)
        w, h, _ = profile(s)
        ring = []
        for a, up in zip(SECTION_ACROSS * w, SECTION_UP * h):
            base = p - 0.5 * h * b * (not on_globe) + a * across
            d = unit(base - GLOBE_CENTRE)
            if np.linalg.norm(base - GLOBE_CENTRE) < 19:  # near the globe: laid on (or kept above) what is below
                floor = outermost(below, d) + MUSCLE_CLEARANCE
                rho = floor if on_globe else max(floor, np.linalg.norm(base - GLOBE_CENTRE))
                base = GLOBE_CENTRE + (rho + lift - MUSCLE_CLEARANCE) * d
            ring.append(len(verts))
            verts.append(base + up * (d if on_globe else b))
        rings.append(ring)
    for j, (lo, hi) in enumerate(zip(rings, rings[1:])):
        mat = profile(0.5 * (stations[j] + stations[j + 1]))[2]
        faces += [(lo[k], lo[(k + 1) % 8], hi[(k + 1) % 8], hi[k]) for k in range(8)]
        face_mat += [mat] * 8
    grid, rim = disc_grid(2)
    for ring, mat in ((rings[0], profile(stations[0])[2]), (rings[-1], profile(stations[-1])[2])):
        centre = len(verts)
        verts.append(0.5 * (verts[ring[2]] + verts[ring[6]]))  # mid-thickness, on the laid underside
        where = {ij: ring[k] for k, ij in enumerate(rim)} | {(1, 1): centre}
        faces += grid_faces(2, lambda i, j: where[i, j])
        face_mat += [mat] * 4
    return np.array(verts), faces, face_mat


def cage_mesh(name, verts, faces, face_mat, slots):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts.tolist(), [], faces)
    for poly, m in zip(mesh.polygons, face_mat):
        poly.use_smooth, poly.material_index = True, m
    add_slots(mesh, slots)
    return mesh


def nasal_half(verts, faces, face_mat):
    """The section's cut: faces whose centre is nasal (x > 0), or None when nothing is left."""
    keep = [i for i, f in enumerate(faces) if verts[list(f), 0].mean() > 1e-6]
    if not keep:
        return None
    used = sorted({v for i in keep for v in faces[i]})
    remap = {v: n for n, v in enumerate(used)}
    return verts[used], [tuple(remap[v] for v in faces[i]) for i in keep], [face_mat[i] for i in keep]


def bvh(obj):
    depsgraph = bpy.context.evaluated_depsgraph_get()
    depsgraph.update()
    return BVHTree.FromObject(obj, depsgraph)


def clearance(obj, below):
    """Gaps between the smooth muscle's vertices near the globe and the smooth surfaces under them
    (negative = inside), with those vertices."""
    co = limit_positions(obj)
    co = co[np.linalg.norm(co - GLOBE_CENTRE, axis=1) < 16]
    gaps = np.full(len(co), math.inf)
    for tree in below:
        for n, c in enumerate(co):
            loc, normal, _, dist = tree.find_nearest(Vector(c), 3.0)
            if loc is not None:  # inside lies along the inward normal; beside a thin band's edge, below its plane, is not
                gap = (Vector(c) - loc).dot(normal)
                gaps[n] = min(gaps[n], gap if gap >= 0 or gap <= -0.7 * dist else dist)
    close = gaps < math.inf
    return gaps[close], co[close]


def add_muscle(name, line, contact, stations, profile, below):
    clear, obj = np.full(len(stations), MUSCLE_CLEARANCE), None
    along = np.r_[0, np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]
    for _ in range(8):  # the smooth surface sags between cage rings: lift the rings there until it clears
        if obj is not None:
            mesh = obj.data
            bpy.data.objects.remove(obj)
            bpy.data.meshes.remove(mesh)
        verts, faces, face_mat = muscle_cage(line, contact, stations, profile, below, clear)
        obj = cage_object(cage_mesh(name, verts, faces, face_mat, MUSCLE_COLOURS), GROUPS['muscles'][0], verts, fit=False)
        gaps, where = clearance(obj, below)
        gap = gaps.min() if len(gaps) else math.inf
        if gap >= 0.8 * MUSCLE_CLEARANCE:
            break
        at = np.array([along[np.argmin(np.linalg.norm(line - c, axis=1))] for c in where])
        nearest = np.argmin(np.abs(stations[None, :] - at[:, None]), axis=1)
        for k in range(len(stations)):
            short = gaps[nearest == k]
            if len(short) and short.min() < MUSCLE_CLEARANCE:
                clear[k] = min(clear[k] + MUSCLE_CLEARANCE - short.min(), MUSCLE_MAX_LIFT)
    length = polyline_at(line, 0)[2]
    print(f'{name}: path {length:.1f} mm, arc of contact {contact:.1f} mm, smallest gap to what lies below {gap * 1000:.0f} um (rings lifted {clear.min() * 1000:.0f}-{clear.max() * 1000:.0f} um)')
    half = nasal_half(verts, faces, face_mat)
    if half is not None:
        cage_object(cage_mesh(name + ' ·half', *half, MUSCLE_COLOURS), GROUPS['muscles'][1], half[0], fit=False)
    along_uvs(obj.data, stations)
    return obj


def along_uvs(mesh, stations):
    """UVs for the GLB: u along the muscle (station / length, 0 at the insertion, 1 at the origin), v round
    its 8-vertex section (k / 8, the seam's far side 1); each end cap's centre sits at v = 0.5."""
    rings = 8 * len(stations)
    uv = mesh.uv_layers.new(name='UVMap')
    for poly in mesh.polygons:
        ks = [v % 8 for v in poly.vertices if v < rings]
        for loop_index, v in zip(poly.loop_indices, poly.vertices):
            if v >= rings:  # a cap's centre: the first cap closes the insertion end
                uv.data[loop_index].uv = (float(v != rings), 0.5)
                continue
            j, k = divmod(v, 8)
            uv.data[loop_index].uv = (stations[j] / stations[-1], 1.0 if k == 0 and 7 in ks else k / 8)


def stations_along(contact, total, keys=(), arc_step=2.0, free_step=6.0):
    free = np.linspace(contact, total, max(2, math.ceil((total - contact) / free_step) + 1))[1:]
    leaving = contact + np.array([1.5, 3.5])  # denser where the muscle lifts off the globe
    free = free[np.min(np.abs(free[:, None] - leaving[None, :]), axis=1) > 1.0]
    s = np.unique(np.r_[np.linspace(0, contact, max(2, math.ceil(contact / arc_step) + 1)), leaving, free])
    placed = []
    for key in keys:  # a station exactly at each key (a tendon's end, the trochlea), replacing the nearest
        i = int(np.argmin(np.abs(s[1:-1] - key))) + 1
        if s[i] in placed:  # keys closer than a step (a short tendon's edge and end): both stay
            s = np.sort(np.r_[s, key])
        else:
            s[i] = key
        placed.append(key)
    return np.unique(s)


def lerp(a, b, x):
    return a + (b - a) * np.clip(x, 0, 1)


def rectus(name):
    key, insertion, tendon = RECTI[name]
    line, trim, _, width, thick = reference_muscle(key, insertion)
    contact, total = contact_length(line, thick), polyline_at(line, 0)[2]

    def profile(s):  # the reference's width and thickness, a thin tendon blending into its belly
        w, h = width(s) * lerp(0.92, 1, s / TENDON_EDGE), thick(s)
        if s <= tendon + 2.0:
            h = lerp(thin_tendon(s, tendon), h, (s - tendon) / 2.0)
        return w, h, int(s <= tendon)
    print(f'{name}: reference cut back {trim:.1f} mm to the insertion; path {total:.1f} mm vs published muscle + tendon {REFERENCE_LENGTHS[name]:.1f}')
    RECTUS_INSERTIONS[name] = dict(centre_mm=line[0].round(4).tolist(), back=unit(line[1] - line[0]).round(5).tolist(), width_mm=round(width(0), 3))
    return line, contact, stations_along(contact, total, (TENDON_EDGE, tendon), free_step=3.0), profile


def superior_oblique():
    line, _, knots, width, thick = reference_muscle('superior_oblique')
    pts = np.array([polyline_at(line, k)[0] for k in knots])
    turn = [math.acos(np.clip(unit(pts[i] - pts[i - 1]) @ unit(pts[i + 1] - pts[i]), -1, 1)) for i in range(1, len(pts) - 1)]
    at_trochlea = float(knots[1 + int(np.argmax(turn))])  # the reference's sharpest turn
    contact, total = contact_length(line, thick), polyline_at(line, 0)[2]
    tendon_end = at_trochlea + SO_DIRECT_TENDON

    def profile(s):  # a thin fanned band on the globe and under the superior rectus, a cord at the trochlea
        w, h = width(s) * lerp(0.92, 1, s / TENDON_EDGE), thick(s)
        if s < at_trochlea - 4.0:
            h = min(h, thin_tendon(s, at_trochlea - 4.0))
        return w, h, int(s <= tendon_end)
    print(f'superior oblique: reflected tendon {at_trochlea:.1f} mm vs published 19.5, direct part {total - at_trochlea:.1f} vs 42.0')
    keys = (TENDON_EDGE, at_trochlea - 2.0, at_trochlea, at_trochlea + 2.0, tendon_end)
    return line, contact, stations_along(contact, total, keys, free_step=3.0), profile, polyline_at(line, at_trochlea + 1.5)


def inferior_oblique():
    # The reference's last knot is its attachment strip's centroid, forward of the belly (the insertion
    # runs obliquely), so its centre line hooks 66° back on itself there: the insertion is the knot before.
    _, _, knots, _, _ = reference_muscle('inferior_oblique')
    line, _, _, width, thick = reference_muscle('inferior_oblique', cut_mm=knots[1])
    contact, total = contact_length(line, thick), polyline_at(line, 0)[2]

    def profile(s):  # the reference fans to 11 mm in its last 3 mm; capped at the published insertion
        w, h = min(width(s), IO_INSERTION_WIDTH) * lerp(0.92, 1, s / TENDON_EDGE), thick(s)
        if s <= IO_TENDON + IO_BELLY_RISE:
            h = lerp(thin_tendon(s, IO_TENDON), h, (s - IO_TENDON) / IO_BELLY_RISE)
        return w, h, int(s <= IO_TENDON)
    print(f'inferior oblique: path {total:.1f} mm vs published 37.0')
    keys = (TENDON_EDGE, IO_TENDON, IO_TENDON + IO_BELLY_RISE)
    return line, contact, stations_along(contact, total, keys, free_step=3.0), profile


def torus(name, centre, axis, radius, tube, slot, segments=(16, 6)):
    """A ring cage: segments[0] round the ring, segments[1] round its tube; no caps, all quads."""
    nu, nv = segments
    u = unit(np.cross(axis, [0.3, 1, 0.2]))
    v = np.cross(axis, u)
    verts = []
    for i in range(nu):
        out = math.cos(2 * math.pi * i / nu) * u + math.sin(2 * math.pi * i / nu) * v
        verts += [centre + radius * out + tube * (math.cos(2 * math.pi * j / nv) * out + math.sin(2 * math.pi * j / nv) * axis) for j in range(nv)]
    faces = [(i * nv + j, ((i + 1) % nu) * nv + j, ((i + 1) % nu) * nv + (j + 1) % nv, i * nv + (j + 1) % nv) for i in range(nu) for j in range(nv)]
    verts = np.array(verts)
    cage_object(cage_mesh(name, verts, faces, [0] * len(faces), slot), GROUPS['muscles'][0], verts, fit=False)
    if verts[:, 0].min() > 0:
        cage_object(cage_mesh(name + ' ·half', verts, faces, [0] * len(faces), slot), GROUPS['muscles'][1], verts, fit=False)


# Built bottom to top: a muscle is laid on the globe and on every muscle built before it (the
# superior oblique's tendon under the superior rectus, the inferior oblique under the lateral rectus).
REFERENCE_LENGTHS = {'medial rectus': 44.5, 'inferior rectus': 45.5, 'superior rectus': 47.6, 'lateral rectus': 49.4}  # [S]
below = [bvh(shell_obj)]
RECTUS_INSERTIONS = {}  # name: insertion centre, the muscle's way back from it, width (rectus())
*so_build, (trochlea_at, trochlea_axis, _) = superior_oblique()
for name, make in (('medial rectus', lambda: rectus('medial rectus')), ('inferior rectus', lambda: rectus('inferior rectus')),
                   ('superior oblique', lambda: so_build), ('superior rectus', lambda: rectus('superior rectus')),
                   ('inferior oblique', inferior_oblique), ('lateral rectus', lambda: rectus('lateral rectus'))):
    below.append(bvh(add_muscle(name, *make(), below)))
# Where the anterior ciliary arteries leave the recti for the globe (growScleraVessels.py).
json.dump(RECTUS_INSERTIONS, open(blend_path.replace('.blend', '-insertions.json'), 'w'))
torus('annulus of Zinn', ORBIT_APEX, unit(CANAL_DIRECTION), ANNULUS_RADIUS, ANNULUS_TUBE, {'annulus of Zinn': (0.85, 0.82, 0.74, 1.0)})
torus('trochlea', trochlea_at, trochlea_axis, 1.2, 0.3, {'trochlea': (0.8, 0.85, 0.9, 1.0)}, (8, 6))
print(f'reference scale {REF_SCALE:.5f}; annulus of Zinn at {np.round(ORBIT_APEX, 2)}, radius {ANNULUS_RADIUS:.2f} mm; reference nerve passes {np.linalg.norm(NERVE_REFERENCE[_near] - ORBIT_APEX):.2f} mm from it')

# Markers on the retina: fovea at the back pole (its offset from the axis is unsettled), disc nasal.
marks = collection('marks')
for name, r_off, size, colour in [('fovea', 0.0, 0.75, (0.3, 0.05, 0.02, 1)), ('optic disc', DISC_FOVEA_MM, DISC_DIAMETER / 2, (1.0, 0.85, 0.6, 1))]:
    al_m = math.pi - r_off / RETINA_SEMI_AXIS_EQ
    centre = np.array([rho_retina(al_m) * math.sin(al_m), 0.0, CZ + rho_retina(al_m) * math.cos(al_m)])
    bpy.ops.mesh.primitive_circle_add(vertices=48, radius=size, fill_type='NGON', location=tuple(centre * 0.995 + np.array([0, 0, CZ]) * 0.005))
    obj = bpy.context.object
    obj.name = name
    obj.rotation_euler = (0, -(math.pi - al_m), 0)
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = colour
    obj.data.materials.append(mat)
    for c in obj.users_collection:
        c.objects.unlink(obj)
    marks.objects.link(obj)

# The measured OCT points themselves, to check the model against.
ref = collection('OCT points (measured)')
cloud = bpy.data.meshes.new('OCT points')
cloud.from_pydata(pts[::3].tolist(), [], [])
ref.objects.link(bpy.data.objects.new('OCT points', cloud))

cam_data = bpy.data.cameras.new('preview')
cam_data.type = 'ORTHO'
cam_data.ortho_scale = 34
cam_data.clip_end = 500
cam = bpy.data.objects.new('preview', cam_data)
cam.location = (0, -80, -12.5)
cam.rotation_euler = (math.pi / 2, math.pi / 2, 0)  # look along +y, cornea to the left
scene.collection.objects.link(cam)
scene.camera = cam
scene.render.engine = 'BLENDER_WORKBENCH'
scene.display.shading.light = 'STUDIO'
scene.display.shading.color_type = 'MATERIAL'
scene.render.resolution_x = 1700
scene.render.resolution_y = 1500
scene.render.filepath = png_path
whole.hide_render = True
ref.hide_render = True
if RENDER:
    bpy.ops.render.render(write_still=True)
# Second picture: the cornea from the front, the smooth surface with its low-poly cage drawn on it.
smooth = bpy.data.objects['outer shell'].copy()
scene.collection.objects.link(smooth)
smooth.data = smooth.data.copy()
smooth.data.materials.clear()
smooth.data.materials.append(bpy.data.materials['sclera outer'])  # one slot: both slots' faces take it
wire = bpy.data.objects['outer shell'].copy()
wire.data = wire.data.copy()
scene.collection.objects.link(wire)
wire.modifiers.clear()
mod = wire.modifiers.new('wire', 'WIREFRAME')
mod.thickness = 0.05
dark = bpy.data.materials.new('wire')
dark.diffuse_color = (0.9, 0.1, 0.1, 1)
wire.data.materials.clear()
wire.data.materials.append(dark)
wire.location = (0, 0, 0.05)
for c in (section, marks):
    c.hide_render = True
cam.location = (0, 0, 60)
cam.rotation_euler = (0, 0, 0)
cam_data.ortho_scale = 15
scene.render.resolution_y = 1700
scene.render.filepath = png_path.replace('.png', '_topology.png')
if RENDER:
    bpy.ops.render.render(write_still=True)
bpy.data.objects.remove(wire)
bpy.data.objects.remove(smooth)
for c in (section, marks):
    c.hide_render = False
# The measured bins are noisy in slope (Catmull-Clark of the cage would shade that ripple, worst at
# the apex, where every reflection shows it). For the export only, the shell takes the normals of
# the profile smoothed over 0.8 mm. Holds while the shell is a surface of revolution.
def gaussian_filter1d(values, sigma, mode):
    # Both ends of the profile are poles: across a pole dr/ds mirrors evenly and dz/ds oddly.
    # Padding dz/ds with its end value instead tilts the normals there into a cone (a dent).
    half_width = int(3 * sigma)
    kernel = np.exp(-0.5 * (np.arange(-half_width, half_width + 1) / sigma) ** 2)
    padded = np.pad(values, half_width, mode='reflect', reflect_type=mode)
    return np.convolve(padded, kernel / kernel.sum(), mode='valid')


shell =np.asarray(outer, dtype=float)
arc = np.r_[0, np.cumsum(np.hypot(*np.diff(shell, axis=0).T))]
arc_fine = np.linspace(0, arc[-1], 6000)
shell_fine = np.stack([np.interp(arc_fine, arc, shell[:, 0]), np.interp(arc_fine, arc, shell[:, 1])], 1)
sigma = 0.8 / (arc[-1] / 6000)  # 0.8 mm: the measured bins are noisier than that in slope
tan_r = gaussian_filter1d(np.gradient(shell_fine[:, 0]), sigma, mode='even')
tan_z = gaussian_filter1d(np.gradient(shell_fine[:, 1]), sigma, mode='odd')
print('normal tilt (deg) at r = 0.1, 0.3, 0.6, 1.0 mm:', [round(math.degrees(math.atan2(-tan_z[i], tan_r[i])), 2) for i in np.searchsorted(shell_fine[:1500, 0], [0.1, 0.3, 0.6, 1.0])], 'sphere R 7.8 would give 0.73, 2.2, 4.41, 7.37')
norm_rz = np.stack([-tan_z, tan_r], 1)
norm_rz *= np.sign((norm_rz * (shell_fine - [0, CZ])).sum(1, keepdims=True))  # outward
norm_rz /= np.linalg.norm(norm_rz, axis=1, keepdims=True)
norm_rz[0] = (0, 1)
depsgraph = bpy.context.evaluated_depsgraph_get()
shell_obj = bpy.data.objects['outer shell']
applied = bpy.data.meshes.new_from_object(shell_obj.evaluated_get(depsgraph))
co = np.array([v.co for v in applied.vertices])
rad = np.hypot(co[:, 0], co[:, 1])
idx = np.array([np.argmin((shell_fine[:, 0] - r) ** 2 + (shell_fine[:, 1] - z) ** 2) for r, z in zip(rad, co[:, 2])])
radial = co[:, :2] / np.maximum(rad, 1e-9)[:, None]
normals = np.c_[radial * norm_rz[idx, 0:1], norm_rz[idx, 1]]
# The nerve is no surface of revolution: it and its foot keep their own normals.
off_profile = np.hypot(shell_fine[idx, 0] - rad, shell_fine[idx, 1] - co[:, 2])
w = (smoothstep(SHEATH_FOOT + 0.5, SHEATH_FOOT + 2.5, np.linalg.norm(co - exit_centre, axis=1)) * (1 - smoothstep(0.05, 0.3, off_profile)))[:, None]
own = np.array([v.normal for v in applied.vertices])
normals = w * normals + (1 - w) * own
normals /= np.linalg.norm(normals, axis=1, keepdims=True)
applied.normals_split_custom_set_from_vertices(normals.tolist())
# The muscles and pulleys go out as their subdivided meshes too, so the occlusion bake writes a value
# on every vertex the file carries; each object gets its cage back after the export.
cages = {shell_obj: shell_obj.data}
shell_obj.data = applied
for obj in GROUPS['muscles'][0].objects:
    cages[obj] = obj.data
    obj.data = bpy.data.meshes.new_from_object(obj.evaluated_get(depsgraph))
for obj in cages:
    obj.modifiers['Subdivision'].show_viewport = False
started = time.time()
ambient_occlusion.bake(applied, [obj.data for obj in GROUPS['muscles'][0].objects])
print(f'ambient occlusion baked in {time.time() - started:.1f} s')
depsgraph.update()
for obj in bpy.data.objects:
    obj.select_set(obj.name in whole.all_objects)
bpy.ops.export_scene.gltf(
    filepath=blend_path.replace('.blend', '-shell.glb'),
    export_format='GLB',
    use_selection=True,
    export_apply=True,
    export_yup=False,
    export_materials='EXPORT',
    export_attributes=True,  # `_OCCLUSION`; the only underscore attribute the meshes carry
)
for obj, cage in cages.items():
    applied, obj.data = obj.data, cage
    obj.modifiers['Subdivision'].show_viewport = True
    bpy.data.meshes.remove(applied)
# Everything from here on is Blender's own: the GLB is already written.
if not EXPORT_ONLY:
    eye_reference.build(whole, section, marks, ref)
    apply_bench_link.apply_link(scene, '')
    rig = collection('rig')  # every top-level thing a collection: the frame, the cameras
    for obj in list(scene.collection.objects):
        rig.objects.link(obj)
        scene.collection.objects.unlink(obj)
    # Saved beside, then swapped in whole: a viewer that reloads the .blend never reads half a file.
    saving = blend_path.replace('.blend', '.saving.blend')
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=saving)
    bpy.ops.file.make_paths_relative()  # the maps and HDRIs stay where they are, beside the .blend
    bpy.ops.wm.save_mainfile()
    os.replace(saving, blend_path)
