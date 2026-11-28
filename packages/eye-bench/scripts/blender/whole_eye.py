"""Blender: a whole eye at true scale. Front = radial profiles of one OCT point cloud (measured);
back = literature shape (see SOURCES). 1 unit = 1 mm, corneal apex at the origin, +z out of the eye.
Exports <out>-shell.glb (the browser's model) first, then adds the render reference (eye_reference.py).

B=packages/eye-bench/scripts/blender W=data/raw/eye/rloct
Blender --background --factory-startup --python $B/whole_eye.py -- \
  $W/sample/de9804546cbe_007_point_cloud.npy $B/fit_de98.json $W/whole-eye-de98.blend $W/renders/whole_de98.png
"""
import json
import math
import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import apply_bench_link  # noqa: E402
import eye_reference  # noqa: E402

cloud_path, fit_path, blend_path, png_path = sys.argv[sys.argv.index('--') + 1 :]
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

# --- Inner wall: retina where measured by MRI, wall offset in front, then a straight ciliary guess
wall = lerp_table(INNER_COATS_T, from_back_deg(al)) + lerp_table(SCLERA_T, from_back_deg(al))
rho_inner = rho_outer - wall
inner = np.c_[rho_inner * np.sin(al), CZ + rho_inner * np.cos(al)]
root = np.array([iris_b[-1, 0], (iris_f[-1, 1] + iris_b[-1, 1]) / 2])
ORA_Z = -9.0  # ~6 mm behind the limbus along the wall [M]
keep = inner[:, 1] < ORA_Z
retina = inner[keep][::-1]  # back pole -> ora
ciliary = np.vstack([inner[keep][0], [root[0] + 0.3, root[1] - 1.6], root])  # GUESS: no measured shape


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
# name: (profile pieces, material colours, uv mode, closed loop, ring spacing factor). The outer shell is
# one surface in two pieces that share the limbus ring: a piece per material slot (cornea, then sclera).
PARTS = {
    'outer shell': ((outer[: limbus_i + 1], outer[limbus_i:]), {'cornea front': (0.6, 0.8, 1.0, 0.3), 'sclera outer': (0.93, 0.9, 0.85, 1.0)}, 'azimuthal', False, 1.0),
    'cornea back': ((cornea_b,), {'cornea back': (0.4, 0.6, 0.95, 0.3)}, 'azimuthal', False, 1.0),
    'retina': ((retina,), {'retina': (0.75, 0.25, 0.12, 1.0)}, 'azimuthal', False, 1.0),
    'ciliary body (guess)': ((ciliary,), {'ciliary body (guess)': (0.2, 0.12, 0.1, 1.0)}, 'polar', False, 1.0),
    'iris': ((iris,), {'iris': (0.35, 0.45, 0.55, 1.0), 'iris back': (0.08, 0.05, 0.04, 1.0)}, 'polar', True, 0.45),
    'lens': ((lens,), {'lens': (1.0, 0.95, 0.7, 0.45)}, 'azimuthal', False, 1.0),
}
IRIS_TEXTURE_RADII = (2.00, 5.62)  # true radii the iris texture's rows span (iris_unwrap.py)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.unit_settings.scale_length = 0.001
scene.unit_settings.length_unit = 'MILLIMETERS'


def collection(name):
    c = bpy.data.collections.new(name)
    scene.collection.children.link(c)
    return c


CAP_N = 6  # base cage: the pole cap is CAP_N x CAP_N quads, rings have 4 * CAP_N segments
SUBDIV_LEVELS = 3  # Catmull-Clark levels on top of the cage (each level doubles the segments)


def quad_cap(prof, verts, faces):
    """All-quad pole cap for a profile that starts on the axis: a square grid mapped to a disc
    (relaxed inside, equal angles on its rim), so no triangles meet at the pole.
    Returns the rim's vertex indices by ring position, and the profile left beyond the cap."""
    n, segs = CAP_N, 4 * CAP_N
    r = prof[:, 0]
    falls = np.nonzero(np.diff(r) <= 0)[0]
    mono = prof[: (falls[0] + 1 if len(falls) else len(prof))]
    r_cap = 0.35 * mono[-1, 0]
    base = len(verts)
    ring = [None] * segs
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
                ring[round(phi / (2 * math.pi) * segs) % segs] = base + i * (n + 1) + j
    for _ in range(400):
        grid[1:-1, 1:-1] = (grid[:-2, 1:-1] + grid[2:, 1:-1] + grid[1:-1, :-2] + grid[1:-1, 2:]) / 4
    for i in range(n + 1):
        for j in range(n + 1):
            x, y = grid[i, j] * r_cap
            z = float(np.interp(math.hypot(x, y), np.r_[0, mono[:, 0]], np.r_[mono[0, 1], mono[:, 1]]))
            verts.append((x, y, z))
    for i in range(n):
        for j in range(n):
            q = base + i * (n + 1) + j
            faces.append((q, q + n + 1, q + n + 2, q + 1))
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


def fit_cage_to_surface(obj, targets):
    """Catmull-Clark pulls the smooth surface inside its cage. Move the cage until the subdivided
    surface passes through the target points (the measured profile): a fixed-point iteration."""
    mesh = obj.data
    n = len(mesh.vertices)
    cage = targets.copy()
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
        miss = targets - limit
        worst = float(np.abs(miss).max())
        cage += miss
    return worst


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
    if half:  # keep y >= 0; grid rows and ring edges lie on y = 0, so the cut is clean
        keep = [i for i, f in enumerate(faces) if sum(verts[v][1] for v in f) / 4 > 1e-6]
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
    s_by_piece = []
    for piece in pieces:
        prof = np.asarray(piece, dtype=float)
        seg_len = np.r_[0, np.cumsum(np.hypot(*np.diff(prof, axis=0).T))]
        nearest = np.argmin((rad[:, None] - prof[None, :, 0]) ** 2 + (co[:, 2][:, None] - prof[None, :, 1]) ** 2, axis=1)
        s_by_piece.append(seg_len[nearest] / seg_len[-1])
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
    for slot, colour in materials.items():
        mat = bpy.data.materials.get(slot) or bpy.data.materials.new(slot)
        mat.diffuse_color = colour
        mesh.materials.append(mat)
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    coll.objects.link(obj)
    sub = obj.modifiers.new('Subdivision', 'SUBSURF')
    sub.levels = sub.render_levels = SUBDIV_LEVELS
    miss = fit_cage_to_surface(obj, co)
    non_quads = sum(1 for poly in mesh.polygons if len(poly.vertices) != 4)
    print(f'mesh {name}: cage {len(mesh.polygons)} faces, {non_quads} non-quads, surface misses the profile by {miss * 1000:.1f} um at most')
    return obj


whole = collection('whole eye')
section = collection('section (half)')
for name, part in PARTS.items():
    build(name, part, False, whole)
    build(name + ' ·half', part, True, section)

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
unit = co[:, :2] / np.maximum(rad, 1e-9)[:, None]
normals = np.c_[unit * norm_rz[idx, 0:1], norm_rz[idx, 1]]
applied.normals_split_custom_set_from_vertices(normals.tolist())
cage = shell_obj.data
shell_obj.data = applied
shell_obj.modifiers['Subdivision'].show_viewport = False
depsgraph.update()
for obj in bpy.data.objects:
    obj.select_set(obj.name in whole.objects)
bpy.ops.export_scene.gltf(
    filepath=blend_path.replace('.blend', '-shell.glb'),
    export_format='GLB',
    use_selection=True,
    export_apply=True,
    export_yup=False,
    export_materials='EXPORT',
)
applied, shell_obj.data = shell_obj.data, cage
shell_obj.modifiers['Subdivision'].show_viewport = True
bpy.data.meshes.remove(applied)
# Everything from here on is Blender's own: the GLB is already written.
eye_reference.build(whole, section, marks, ref)
apply_bench_link.apply_link(scene, '')
bpy.ops.wm.save_as_mainfile(filepath=blend_path)
bpy.ops.file.make_paths_relative()  # the maps and HDRIs stay where they are, beside the .blend
bpy.ops.wm.save_mainfile()
