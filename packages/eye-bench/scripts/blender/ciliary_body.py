"""Blender: the ciliary body for whole_eye.py, from the iris root to the ora serrata. One quad cage of its
inner face (the wedge's outer face is the sclera's, left to the tissue map) carrying the processes as
geometry: major processes standing in toward the lens equator, no two alike (hashed length, height, width,
lean, lumps; some forked, some joined at the head, giant ones nasally), minor ones in the valleys. One
Catmull-Clark level goes into the GLB (two render in Blender). The uv is (height above the processes'
floor, distance behind the iris root), mm, which ciliaryFragment.wesl shades by; the fine convolutions
and the pars plana's striae are the shader's, not geometry.
Tags as in whole_eye.py; Duane = Duane's Foundations vol. 1 ch. 13, IOVS = Rathaur et al. 2026 (zonule).
"""
import math

import bmesh
import bpy
import numpy as np

NAME = 'ciliary body'
MATERIAL_COLOUR = (0.25, 0.16, 0.13, 1.0)  # viewport only; the looks are ciliaryFragment.wesl's and eye_reference's
SEED = 7
# The floor's meridian line. It leaves the iris root ROOT_TILT_DEG off the axis and turns to KNEE_TILT_DEG
# over the pars plicata, then runs as the pars plana to the ora, along the retina there.
PLICATA_MM = 2.0  # pars plicata, root to the processes' tails, 2 mm in the adult [S: Duane]
ROOT_TILT_DEG = 30  # [M] sets the heads' crests ~1.4 mm off the lens equator: 1-1.5 mm [S: Duane]
KNEE_TILT_DEG = 50  # [M] pars plana then 3.8 mm to the ora: 3.5 nasal, 4 temporal [S: Duane]
# The model's globe is ~1 mm wider at the angle than an average eye (iris root r 6.64 mm, the sulcus's
# 11.2 mm diameter [S: Duane]), so this floor leaves the wedge ~1 mm thick to the knee [V: tissue map],
# where UBM measures 0.7-0.8 mm at 1 mm behind the spur [S: Clin Ophthalmol 2021] [M].
PROCESS_COUNT = 74  # major processes 67-83 [S: IOVS], 70-80 [S: Duane]; about as many minor ones [S: IOVS]
COLUMNS_PER_PROCESS = 6  # crest, right flank, valley, minor crest, valley, next one's left flank
LENGTH_MM = (1.2, 2.0)  # major processes 1.2-1.8 mm [S: IOVS], the pars plicata 2 mm [S: Duane]
HEIGHT_MM = (0.7, 1.05)  # head height 0.8-1 mm [S: InTech 2012], "may reach 1 mm" [S: Duane]
HEAD_START_MM = 0.5  # heads start anywhere up to this behind the root: staggered from behind [V: Moran CORE] [M]
HEAD_RISE_MM = 0.2  # the blunt rounded head ("rounded beaks" [S: Duane]) reaches full height over this [M]
BODY_SAG, TAIL_FROM = 0.15, 0.8  # a crest sinks a little over its body and ends blunt, tapering over its last 20% [M]
FLANK_SHARE = 0.85  # flank vertices at this share of the crest: a broad rounded ridge after subdivision [M]
# Flanks pushed out by this at full height, at most MAX_SPREAD: processes ~0.5 mm wide [S: Duane],
# crowded, widths and gaps uneven [V: Moran CORE]. A valley floor keeps VALLEY_ROOM columns between
# the flanks, its two valley columns and the minor crest at VALLEY_AT across it [M].
WIDTH_COLUMNS, MAX_SPREAD, VALLEY_ROOM, VALLEY_AT = (0.5, 1.15), 1.35, 1.2, (0.3, 0.5, 0.7)
LEAN_COLUMNS = 0.35  # a process's tail drifts round the eye by up to this [M]
JITTER_COLUMNS = 0.6  # each process sits off its even angle by up to this (6 columns a pitch), even again at the ora [M]
# The crest swells and sways along its length, "sausagelike" [S: Duane], beaded [V: Moran CORE]: crest
# height x (1 +- LUMP), width x (1 +- SWELL), shifted +- WOBBLE columns (one ~0.08 mm), each a wave of
# its own length and phase, at least four cage rows long [M].
LUMP, SWELL, WOBBLE, WAVE_MM = 0.2, 0.3, 0.7, (0.4, 0.8)
FORKED = 0.25  # share whose tail splits in two ("minor plicae at the ends of the ridges" [S: Duane]) [M]
JOINED, JOIN_SHARE, JOIN_MM = 0.15, 0.45, 0.5  # neighbours joined at their heads [S: Duane], how high, how far [M]
GIANT, GIANT_SCALE = 3, (1.25, 1.4, 1.1)  # giant processes, nasal horizontal meridian (+x) [S: Duane]: h, w, length [M]
MINOR = 0.85  # valleys holding a minor process [S: IOVS, ~equal numbers]
MINOR_START_MM = (0.7, 1.2)  # in the plicata's back part ("posterior third" [S: Duane]) [M]
MINOR_LENGTH_MM = (0.5, 1.0)  # [S: IOVS]
MINOR_HEIGHT_MM = (0.3, 0.5)  # lumpy like the majors, by LUMP x 1.5 [M]
# Cage rows behind the root: dense over the heads, 0.1 mm over the bodies (the beading's waves), then
# ~0.8 mm over the flat pars plana (its striae are the shader's: ridges a few um high, too low for geometry).
PLICATA_ROWS_MM = (0.0, 0.06, 0.15, 0.27, *np.round(np.arange(0.4, 2.15, 0.1), 2), 2.35, 2.6)
PLANA_ROW_MM = 0.8
SUBDIV_LEVELS, RENDER_LEVELS = 1, 2


def smoothstep(e0, e1, x):
    t = np.clip((np.asarray(x, float) - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def tilt(deg):
    """Unit (r, z) direction pointing back, deg off the axis toward +r."""
    return np.array([math.sin(math.radians(deg)), -math.cos(math.radians(deg))])


def hermite(p0, t0, p1, t1, n):
    k = np.linalg.norm(p1 - p0)
    t = np.linspace(0, 1, n)[:, None]
    return ((2 * t**3 - 3 * t**2 + 1) * p0 + (t**3 - 2 * t**2 + t) * k * t0
            + (3 * t**2 - 2 * t**3) * p1 + (t**3 - t**2) * k * t1)


def base_profile(root, retina_front):
    """The processes' floor in (r, z), ora first (the order of the profiles JSON): from the iris root to the
    retina's front point (retina_front: the retina's profile, ora first), meeting it along its own direction."""
    ora = retina_front[0]
    ora_back = (retina_front[4] - ora) / np.linalg.norm(retina_front[4] - ora)
    d0, d1 = tilt(ROOT_TILT_DEG), tilt(KNEE_TILT_DEG)
    knee = root + PLICATA_MM * (d0 + d1) / np.linalg.norm(d0 + d1)
    line = np.vstack([hermite(root, d0, knee, d1, 200), hermite(knee, d1, ora, ora_back, 400)[1:]])
    return line[::-1]


def floor_frames(line, stations):
    """Per station (mm behind the root along the floor): the floor point and its unit normal into the eye."""
    line = line[::-1]
    arc = np.r_[0, np.cumsum(np.hypot(*np.diff(line, axis=0).T))]
    points = np.c_[np.interp(stations, arc, line[:, 0]), np.interp(stations, arc, line[:, 1])]
    ahead = np.c_[np.interp(stations + 1e-3, arc, line[:, 0]), np.interp(stations + 1e-3, arc, line[:, 1])]
    behind = np.c_[np.interp(stations - 1e-3, arc, line[:, 0]), np.interp(stations - 1e-3, arc, line[:, 1])]
    tangent = ahead - behind
    tangent /= np.linalg.norm(tangent, axis=1, keepdims=True)
    return points, np.c_[tangent[:, 1], -tangent[:, 0]], arc[-1]  # (r, z) normal turned toward -r


def process_height(s, start, length, height):
    """Crest height along a major process: a rounded head, a sagging body, a tail sinking into the pars plana."""
    x = s - start
    u = x / length
    return height * smoothstep(0, HEAD_RISE_MM, x) * (1 - BODY_SAG * smoothstep(0.25, 0.7, u)) * (1 - smoothstep(TAIL_FROM, 1.0, u)) * (x >= 0)


def cage_heights(stations, rng):
    """Height above the floor (rows x columns) and each vertex's shift round the eye, in columns."""
    n = PROCESS_COUNT
    cols = n * COLUMNS_PER_PROCESS
    h, shift = np.zeros((len(stations), cols)), np.zeros((len(stations), cols))
    crest_deg = np.degrees(2 * np.pi * np.arange(n) / n)
    nasal = np.argsort(np.minimum(crest_deg, 360 - crest_deg))[:GIANT]
    scale = np.ones((n, 3))
    scale[nasal] = GIANT_SCALE
    height = rng.uniform(*HEIGHT_MM, n) * scale[:, 0]
    width = rng.uniform(*WIDTH_COLUMNS, n) * scale[:, 1]
    length = rng.uniform(*LENGTH_MM, n) * scale[:, 2]
    start = rng.uniform(0, HEAD_START_MM, n)
    lean = rng.uniform(-LEAN_COLUMNS, LEAN_COLUMNS, n)
    jitter = rng.uniform(-JITTER_COLUMNS, JITTER_COLUMNS, n)
    forked, joined, minor = rng.random(n) < FORKED, rng.random(n) < JOINED, rng.random(n) < MINOR
    minor_start, minor_length = rng.uniform(*MINOR_START_MM, n), rng.uniform(*MINOR_LENGTH_MM, n)
    minor_height = rng.uniform(*MINOR_HEIGHT_MM, n)
    wave = np.sin(2 * np.pi * stations[:, None, None] / rng.uniform(*WAVE_MM, (6, n)) + rng.uniform(0, 2 * np.pi, (6, n)))
    lump, wobble = 1 + LUMP * (0.6 * wave[:, 0] + 0.4 * wave[:, 1]), WOBBLE * (0.6 * wave[:, 2] + 0.4 * wave[:, 3])
    swell = 1 + SWELL * wave[:, 4]
    crest = np.array([process_height(stations, start[k], length[k], height[k]) for k in range(n)]).T * lump
    crest[0] = 0  # the root ring stays on the iris root
    u = np.clip((stations[:, None] - start) / length, 0, 1)
    fork = forked * smoothstep(0.45, 0.7, u)
    unlean = 1 - smoothstep(PLICATA_MM + 0.4, stations[-1] - 0.5, stations)[:, None]  # columns even again at the ora
    drift = (lean * u + jitter) * unlean + wobble * (crest > 0)
    c0 = COLUMNS_PER_PROCESS * np.arange(n)
    h[:, c0] = crest * (1 - 0.45 * fork)
    for side in (1, -1):  # the flanks: lower, the crest's height where forked
        h[:, (c0 + side) % cols] = crest * (FLANK_SHARE + (1 - FLANK_SHARE) * fork)
    # Flanks pushed out (full width once half grown). Where two neighbours drift together the facing
    # flanks give way, so the valley between keeps VALLEY_ROOM; its columns then sit across it.
    spread = np.minimum(width * swell * np.minimum(1, 2 * crest / height) + 0.25 * fork, MAX_SPREAD)
    room = 4 + np.roll(drift, -1, axis=1) - drift - spread - np.roll(spread, -1, axis=1)
    squeeze = np.maximum(0, VALLEY_ROOM - room) / 2
    right, left = spread - squeeze, spread - np.roll(squeeze, 1, axis=1)
    shift[:, c0] = drift
    shift[:, c0 + 1] = drift + right
    shift[:, (c0 - 1) % cols] = drift - left
    near_flank, far_flank = 1 + drift + right, 5 + np.roll(drift - left, -1, axis=1)
    for j, across in zip((2, 3, 4), VALLEY_AT):
        shift[:, c0 + j] = near_flank + across * (far_flank - near_flank) - j
    after = (stations[:, None] - start) < JOIN_MM
    join = JOIN_SHARE * np.minimum(crest, np.roll(crest, -1, axis=1)) * after * joined
    m = np.clip((stations[:, None] - minor_start) / minor_length, 0, 1)
    for c in (c0 + 2, c0 + 3, c0 + 4):
        h[:, c] = np.maximum(h[:, c], join)
    h[:, c0 + 3] += minor * minor_height * np.sin(np.pi * m) * (1 + 1.5 * LUMP * wave[:, 5])
    gap = np.diff(np.c_[shift, shift[:, :1]] + np.arange(cols + 1), axis=1).min()
    print(f'{NAME}: {n} major processes, {int(minor.sum())} minor, {int(forked.sum())} forked, {int(joined.sum())} joined at the head, '
          f'giant at {np.round(crest_deg[nasal], 1).tolist()} deg; heights {height.min():.2f}-{height.max():.2f} mm, lengths {length.min():.2f}-{length.max():.2f} mm; '
          f'closest neighbouring columns {gap:.2f} column apart')
    assert gap > 0.1, 'columns cross: a flank overruns a valley'
    return h, shift


def build(line, whole_coll, half_coll, lens_equator):
    """The cage (whole eye) and its nasal half cut from the subdivided surface (section)."""
    rng = np.random.default_rng(SEED)
    _, _, total = floor_frames(line, np.zeros(1))
    plana = np.linspace(PLICATA_ROWS_MM[-1], total, max(2, round((total - PLICATA_ROWS_MM[-1]) / PLANA_ROW_MM) + 1))
    stations = np.r_[PLICATA_ROWS_MM, plana[1:]]
    floor, normal, _ = floor_frames(line, stations)
    h, shift = cage_heights(stations, rng)
    rows, cols = h.shape
    angle = 2 * np.pi * (np.arange(cols) + shift) / cols
    r = floor[:, 0:1] + h * normal[:, 0:1]
    z = floor[:, 1:2] + h * normal[:, 1:2]
    verts = np.stack([r * np.cos(angle), r * np.sin(angle), np.broadcast_to(z, r.shape)], -1).reshape(-1, 3)
    index = lambda i, c: i * cols + c % cols
    faces = [(index(i, c), index(i, c + 1), index(i + 1, c + 1), index(i + 1, c)) for i in range(rows - 1) for c in range(cols)]
    a, b, d = verts[faces[0][0]], verts[faces[0][1]], verts[faces[0][3]]
    if np.cross(b - a, d - a) @ np.r_[normal[0, 0] * a[:2] / np.hypot(*a[:2]), normal[0, 1]] < 0:
        faces = [f[::-1] for f in faces]  # face the cavity: the shader tells the cut's inside by front_facing
    mesh = bpy.data.meshes.new(NAME)
    mesh.from_pydata(verts.tolist(), [], faces)
    mesh.update()
    uv = mesh.uv_layers.new(name='UVMap')
    height, along = h.ravel(), np.repeat(stations, cols)
    for poly in mesh.polygons:
        poly.use_smooth = True
        for loop_index, v in zip(poly.loop_indices, poly.vertices):
            uv.data[loop_index].uv = (height[v], along[v])
    mat = bpy.data.materials.get(NAME) or bpy.data.materials.new(NAME)
    mat.diffuse_color = MATERIAL_COLOUR
    mesh.materials.append(mat)
    obj = bpy.data.objects.new(NAME, mesh)
    whole_coll.objects.link(obj)
    sub = obj.modifiers.new('Subdivision', 'SUBSURF')
    sub.levels, sub.render_levels = SUBDIV_LEVELS, RENDER_LEVELS
    depsgraph = bpy.context.evaluated_depsgraph_get()
    depsgraph.update()
    dense = bpy.data.meshes.new_from_object(obj.evaluated_get(depsgraph))
    co = np.array([v.co for v in dense.vertices])
    rad = np.hypot(co[:, 0], co[:, 1])
    near = np.abs(co[:, 2] - lens_equator[1]) < 0.4
    print(f'{NAME}: cage {len(mesh.vertices)} vertices, {len(mesh.polygons)} quads, GLB {len(dense.vertices)} vertices; '
          f'floor {total:.2f} mm root to ora; nearest crest {rad[near].min() - lens_equator[0]:.2f} mm off the lens equator; '
          f'front z {co[:, 2].max():.3f}')
    dense.name = NAME + ' ·half'
    bm = bmesh.new()
    bm.from_mesh(dense)
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0), plane_no=(1, 0, 0), clear_inner=True)
    bm.to_mesh(dense)
    bm.free()
    half_coll.objects.link(bpy.data.objects.new(dense.name, dense))
    return obj
