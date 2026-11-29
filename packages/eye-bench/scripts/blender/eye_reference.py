"""Blender: the physical render reference for the whole-eye model, a Cycles ground truth to hold the
browser look against. whole_eye.py calls build() after it has written the GLB, so nothing here can
change the browser's model. Refracting cornea and lens, the iris as a mesh dilated by geometry nodes,
a scattering sclera, the browser's tissue shaders in nodes, its maps and the bench's HDRIs. Numbers
mirrored from the browser are checked by tests/services/gpu/shaders/eyeBlenderReference.parity.test.ts.
"""
import json
import math
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree

EYE_RAW = Path(__file__).resolve().parents[4] / 'data' / 'raw' / 'eye'
IRIS_MAP = EYE_RAW / 'iris' / 'polar_relief.png'
SCLERA_MAP = EYE_RAW / 'sclera' / 'sclera_disc.png'
SHEATH_MAP = EYE_RAW / 'sclera' / 'nerve_sheath.png'  # growScleraVessels.py, from a build's -nerve.json
SHEATH_CHART = SHEATH_MAP.with_suffix('.json')
MUSCLE_DETAIL_MAP = EYE_RAW / 'muscle' / 'muscle_detail.png'  # buildMuscleDetail.py
RETINA_DIR = EYE_RAW / 'retina'  # retina_disc.json names its material's maps and decodes them
ENV_DIR = EYE_RAW / 'env'

# Blender is z up; the eye frame (model, GLB, browser) is +y up, +z toward the viewer. Every object
# hangs under one empty that turns the second into the first, so Front view (numpad 1) = bench yaw 0.
EYE_TO_BLENDER = Matrix.Rotation(math.pi / 2, 4, 'X')
# Blender's equirect has +x at its centre and +y to its left; the bench's has eye +z (Blender -y) at
# its centre and eye +x to its left: a quarter turn about z, less the environment's own rotation.
ENV_BASE_TURN_DEG = 90.0
DEFAULT_ENVIRONMENT = 'studio_small_09'
BENCH_BACKGROUND = (0.012, 0.012, 0.013)  # what camera rays see, as the bench draws it

# Pupil dilation, mirrored from src/layers/eye/globe/ (pupilRemap.ts, irisRestRadius.ts, data/).
PUPIL_RADIUS_REST_MM = 2.01
PUPIL_RADIUS_MIN_MM = 1.0
PUPIL_RADIUS_MAX_MM = 4.0
IRIS_COLLARETTE_OUTER_MM = 3.6
IRIS_PHOTO_SPAN_MM = (2.0, 5.62)
IRIS_MARGIN_FIT_MM = 2.1
# The browser keeps the margin's roll a rigid torus and bends it onto the remapped profile from
# 110 deg round the tube over 0.6 tube radii (optics.wesl): here the roll moves rigidly and hands
# over to the area-preserving map across that same band.
ROLL_JOIN_COS = -0.342
ROLL_JOIN_SIN = 0.940
ROLL_BLEND_TUBES = 0.6
BISECTION_STEPS = 24  # 7 mm / 2^24: well under a nanometre

# Optics (optics.wesl). The tear film reflects; its 3 um layer does not bend the ray, the cornea does.
CORNEA_INDEX = 1.376
AQUEOUS_INDEX = 1.336
TEAR_INDEX = 1.337
LENS_INDEX = 1.386
LENS_ABSORPTION_PER_MM = (0.002, 0.006, 0.03)  # lensBody.wesl: the young lens's yellow, R G B
STROMA_INDEX = 1.40  # [M] against the aqueous it reflects ~0.05 %: the iris has no real specular
LIMBUS_INNER_MM = 6.0
LIMBUS_OUTER_MM = 6.75

# Maps (corneaFragment.wesl, sclera.wesl, light.wesl).
IRIS_RELIEF_RANGE_MM = 0.34
IRIS_RELIEF_ZERO = 128
SCLERA_RELIEF_RANGE_MM = 0.08
# The sclera map's alpha is also its superficial vessels' blood, laid over the deep albedo from under
# the conjunctiva (sclera.wesl).
SCLERA_RELIEF_PER_BLOOD = 0.1
SCLERA_VESSEL_ABSORPTION = (0.77, 19.9, 20.4)  # 1/mm, R G B
MEMBRANE_MM = 0.24
TOP_VESSELS_DEPTH_MM = 0.05
PARALLAX_FADE_DEG = (37.5, 40.0)  # polar angle about the globe centre over which the deep layer starts to slide
EYE_CENTRE_MM = (0.0, 0.0, -12.25)
SCLERA_REDUCED_SCATTERING = (52.1, 63.6, 84.5)  # 1/cm, Bashkatov 2009, R G B
SCLERA_ABSORPTION = (0.35, 0.81, 2.23)
# Christensen-Burley's radius is the diffuse mean free path 1 / sigma_tr, in mm (1 unit).
SCLERA_DIFFUSION_MM = tuple(10 / math.sqrt(3 * a * (a + s)) for a, s in zip(SCLERA_ABSORPTION, SCLERA_REDUCED_SCATTERING))
SCLERA_ROUGHNESS = 0.18  # GGX alpha = 0.03 rad, inside the tear film's 0.018-0.05 rad blur
PIGMENT_EPITHELIUM_ALBEDO = (0.03, 0.018, 0.012)  # the iris back's
# Ciliary body (ciliaryFragment.wesl; the ora's colour oraSerrata.wesl's): see the shader for the sources.
CILIARY_HEAD_HEIGHT_MM = 0.9
CILIARY_PLICATA_MM = 2.0
CILIARY_CREST_ALBEDO = (0.3, 0.225, 0.205)
CILIARY_FLANK_ALBEDO = (0.09, 0.055, 0.042)
CILIARY_VALLEY_ALBEDO = (0.03, 0.02, 0.015)
CILIARY_PLANA_ALBEDO = (0.05, 0.031, 0.021)
ORA_ALBEDO = (0.040, 0.018, 0.011)
CILIARY_ORA_BAND_MM = 1.75
CILIARY_PROCESS_COUNT = 74.0
CILIARY_STRIA_WIDTH_MM = 0.05
CILIARY_STRIA_DARKENING = 0.35
CILIARY_STRIA_WANDER = 0.4
CILIARY_BLOTCH_CELL_MM = 0.45
CILIARY_PALLOR = 0.3
CILIARY_PROCESS_TONE = 0.35
CILIARY_LOBE_CELL_MM = 0.09
CILIARY_LOBE_HEIGHT_MM = 0.035
CILIARY_BEAD_CONTRAST = 0.5
CILIARY_VALLEY_LIGHT = 0.55
CILIARY_WET_F0 = 0.02
CILIARY_ROUGHNESS = (0.15, 0.25)  # pars plana, processes
CILIARY_VITREOUS_BASE_MM = 2.0

# Tissue lighting (tissue.wesl): a lobe blur in radians is GGX alpha, so Blender roughness = its root;
# a head-on reflectance F0 is the IOR (1 + √F0) / (1 − √F0); the wet film is the coat, n of tears.
FILM_ROUGHNESS = 0.03
# Iris front (irisFragment.wesl, iris.wesl stromaRadiance): matte, as the aqueous leaves it nothing to
# reflect (STROMA_INDEX); the photo holds the shading of its own light, so the relief keeps this share of
# its slope. The photo wraps round the margin's roll to its waist, folding back on its innermost band.
# Cycles carries the light through the cornea itself, the caustic the browser takes analytically.
IRIS_RELIEF_SHADING = 0.3
# The pupil's edge (iris.wesl pupilEdge, optics.wesl): the photo's innermost ring as a height map, the
# linear luminance of its top 32 rows in 128 cells (the GPU's mip 5), over its mean and span, clamped.
PUPIL_EDGE_COLUMNS = 128.0
PUPIL_EDGE_LUMINANCE_MEAN = 0.081
PUPIL_EDGE_LUMINANCE_SPAN = 0.101
LUMINANCE_WEIGHTS = (0.2126, 0.7152, 0.0722)
PUPIL_EDGE_REACH_MM = 0.06
PUPIL_EDGE_SAMPLES = 4096  # the baked reach, linear between: finer than any vertex ring
# Iris back (irisBackFragment.wesl): structural folds of Schwalbe, contraction folds and circular furrows
# near the pupil [S: names], heights and spans [M], over the tissue's rest radius; mm unless a count.
STRUCTURAL_FOLDS = 70.0
STRUCTURAL_HEIGHT_MM = 0.05
STRUCTURAL_SPREAD = 0.5
STRUCTURAL_START_MM = (0.4, 1.2)
WANDER = 0.15
WANDER_CELLS = 24.0
WANDER_CELL_MM = 1.2
CONTRACTION_FOLDS = 280.0
CONTRACTION_HEIGHT_MM = 0.015
CONTRACTION_END_MM = (0.5, 1.2)
FURROW_PITCH_MM = 0.2
FURROW_DEPTH_MM = 0.02
FURROW_SPAN_MM = (0.15, 0.3, 0.8, 1.2)
CREST_LIFT = 0.8
PIGMENT_ROUGHNESS = 0.5
# Extraocular muscles (muscleFragment.wesl): linear albedos [M]; fascicles ~0.8 mm, bundles ~0.15 mm,
# tendon bundles ~0.4 mm round the section [S: EOM fascicles 0.3-1 mm; hamstring tendons 0.3-1 mm]; mm along
# unless a count round.
BELLY_ALBEDO = (0.30, 0.035, 0.04)
PERIMYSIUM_ALBEDO = (0.36, 0.08, 0.08)
TENDON_ALBEDO = (0.70, 0.65, 0.62)
FASCICLE_SHADE_SPREAD = 0.15
# Random-walk radius, R G B mm: the belly's diffusion length [S: Bergmann 2021, Jacques 2013], the
# tendon's the sclera's; Cycles carries the light itself, so the shader's curvature and groove
# share have no twin here.
BELLY_DIFFUSION_R_MM = 3.0
BELLY_DIFFUSION_GB_MM = 0.6
BELLY_DIFFUSION_MM = (BELLY_DIFFUSION_R_MM, BELLY_DIFFUSION_GB_MM, BELLY_DIFFUSION_GB_MM)
FASCICLES_ROUND = 30.0
BUNDLES_ROUND = 160.0
TENDON_FIBRES_ROUND = 60.0
FASCICLE_SHADE_MM = 10.0
WEAVE_MM = 11.0
WEAVE_FASCICLES = 0.35
WEAVE_ROUND = 2.0
WIDTH_JITTER = 0.7
JITTER_ROUND = 12.0
FASCICLE_RELIEF_MM = 0.05
BUNDLE_RELIEF_MM = 0.023
TENDON_RELIEF_MM = 0.006
GROOVE_OCCLUSION = 0.3  # a groove's cavity: this share of its light, diffuse and reflection, at its deepest
BUNDLE_OCCLUSION = 0.4  # a bundle crease's, at its deepest
# Bundle creases sink by a random share each; a bundle's shade drifts by a share along it.
BUNDLE_DEPTH = (0.5, 1.5)
BUNDLE_SHADE_SPREAD = 0.12
BUNDLE_SHADE_MM = 2.5
# The fine map (buildMuscleDetail.py): a whole count of tiles round the belly's girth,
# slopes as tilts, crease occlusion, glints narrowing the lobe; strengths are the bench sliders' defaults.
DETAIL_TILE_MM = 0.9
DETAIL_STRETCH = 4.0
BELLY_ROUND_MM = 24.0
FIBRE_TILT = 0.4
CRINKLE_TILT = 0.5
FINE_OCCLUSION = 0.5
FIBRE_STRENGTH = 2.25
GLINT_SHARPNESS = 0.65
# The sheath's wrinkles: zero lines of value noise, folds every WRINKLE_SCALE_MM and main wrinkles FOLD_OCTAVE
# times closer across the fibres, cross wrinkles CROSS_OCTAVE closer still leaning ±atan(CROSS_LEAN) by region;
# V floor in a rounded trough, shown in runs, bunched and shifted by the sheath wave; they push the fibres.
WRINKLE_STRENGTH = 0.55
FOLD_STRENGTH = 0.65
MAIN_STRENGTH = 0.7
CROSS_STRENGTH = 2.15
CRINKLE_STRENGTH = 1.0
WRINKLE_SCALE_MM = 1.4
CREASE_OCCLUSION = 0.1
FOLD_OCTAVE = 3.3
CROSS_OCTAVE = 2.2
CROSS_LEAN = 0.55
WRINKLE_RELIEF_MM = (0.2, 0.08, 0.03)  # folds, main, cross
WRINKLE_ELONGATION = 6.0
WRINKLE_WANDER = 1.0
WRINKLE_SHOWN = (0.1, 0.5)
WRINKLE_WARP_SPACINGS = 2.5
FORK_OCTAVE = 2.13
FORK_WEIGHT = 0.35
ZERO_LINE_CELLS = 0.5
CREASE_WIDTH = 0.06
CREST_WIDTH = 0.45
CREST_SHARE = 0.6
GRADIENT_FLOOR = 0.25
WRINKLE_BUNCH = (0.6, 1.4)
BUNCH_SHIFT = 0.4
FIBRE_DISTORTION = 1.0
FIBRE_PUSH = 0.2
FIBRE_KINK = 0.08
DETAIL_SHIFT = 0.6
DETAIL_SHIFT_MM = 3.0
# Blender's noise has no gradient node: a wrinkle's slope across its lines is a step of this many cells.
SLOPE_STEP_CELLS = 0.05
JUNCTION_BLEND_MM = 2.5
SHARE_NOISE_MM = 1.8
SHARE_NOISE_SPAN = 1.0
# Fascicles differ: groove depth drifting along, crest lean 2^±skew, striae count ± a share, striae strength.
RIDGE_DEPTH = (0.35, 1.4)
RIDGE_SKEW = 0.7
STRIA_COUNT_SPREAD = 0.35
BUNDLE_STRENGTH_MIN = 0.3
# No line runs the belly's length: grooves and striae show in runs, cells this many mm along, staggered per
# line, each a random share (≥ RUN_SHARE_MIN) of its cell [S: beef flank photo]; tendon bundles run unbroken;
# shades meet over SHADE_MEET of a fascicle.
FASCICLE_RUN_MM = 14.0
STRIA_RUN_MM = 1.9
RUN_SHARE_MIN = 0.5
SHADE_MEET = (0.2, 0.5)
# The tissue's own duller lobe at TISSUE_GLOSS of water's F0, and over it the wet film as a clear coat: a sharp
# lobe, everywhere, on a smoother normal (FILM_RELIEF_SHARE of the coarse relief, the map's tilt and each wrinkle
# set's trough less what the fluid fills, FILM_THICKNESS · WRINKLE_FILL); the sheath under it undulates gently.
BELLY_LOBE_RAD = 0.14
BELLY_F0 = 0.021
BELLY_ANISOTROPY = 0.35
BELLY_SURFACE = (BELLY_LOBE_RAD, BELLY_F0, 0.0, BELLY_ANISOTROPY)  # lobe (rad), F0, film, anisotropy
TENDON_SURFACE = (0.1, 0.021, 0.0, 0.3)
TISSUE_GLOSS = 0.85
FILM_AMOUNT = 1.0
FILM_LOBE_RAD = 0.02
FILM_THICKNESS = 0.65
FILM_F0 = 0.031
FILM_RELIEF_SHARE = 0.5
WRINKLE_FILL = (0.2, 0.5, 0.7)
SHEATH_WAVE_MM = 4.6
SHEATH_WAVE_RELIEF_MM = 0.12
# Fascia veil: mix(belly, veil, 1 − exp(−depth)), not grown by the view's slant (that reads as velvet), depth
# following each fascicle's shade: bands along the fibres, not blotches.
VEIL_ALBEDO = (0.72, 0.36, 0.40)
VEIL_DEPTH_MIN = 0.1
VEIL_DEPTH_MAX = 0.5
VEIL_DEPTH = (VEIL_DEPTH_MIN, VEIL_DEPTH_MAX)
# The insertion melts into the sclera (tendonMelt.ts): over 4 mm along the midline (or up to a shorter
# tendon's belly), the tendon's side edges wherever it lies on the globe, where its column (a face vertex
# and the underside one under it) lies on the globe, the gap under it gathered per 0.5 mm along, 16
# columns across a half section [M]. The melted vertices drop onto the sclera as the browser's do: the
# face to LIFT_MM over it (under it at the insertion line, rising over LIFT_RISE_MM), the underside
# (normal past UNDERSIDE_FACING into the globe) UNDERSIDE_HASTE times faster, to LIFT_MM under it.
FUSION_MM = 4.0
EDGE_TENDON_MM = 2.0
SIDE_FROM = 0.4
GAP_MM = (0.35, 0.6)
GAP_BIN_MM = 0.5
COLUMNS = 16
REACH_MM = 2.0
CENTRELINE_BINS = 48  # muscleFibreFrames.ts
LIFT_MM = 0.015
LIFT_RISE_MM = 0.5
UNDERSIDE_FACING = -0.5
UNDERSIDE_HASTE = 4
# Trochlea and annulus of Zinn (pulleyFragment.wesl): fibrous streaks in position, one fixed way [M].
PULLEY_ALBEDO = (0.58, 0.55, 0.49)
PULLEY_SURFACE = (0.14, 0.03, 0.4, 0.0)
STREAK_ACROSS_MM = 0.1
STREAK_ALONG_MM = 1.0
STREAK_AXIS = (0.6, 0.0, 0.8)
STREAK_SIDE = (0.0, 1.0, 0.0)
STREAK_RELIEF_MM = 0.006
NO_PERIOD = 65536.0  # a noise period far past the part
# Optic nerve cut end (nerveCutFragment.wesl): fascicles ~0.25 mm in ~30 um pial septa [M].
NERVE_FASCICLE_ALBEDO = (0.70, 0.63, 0.43)
NERVE_SEPTUM_ALBEDO = (0.46, 0.38, 0.32)
NERVE_FASCICLE_MM = 0.25
NERVE_SEPTUM_MM = 0.03
NERVE_FASCICLE_RELIEF_MM = 0.01
NERVE_CUT_SURFACE = (0.2, 0.03, 0.5, 0.0)
# The far ends' dissolve (clip.wesl endFaded; the browser's default, eyeEndFadeMm.constant.ts): the muscles
# along their fibres, the nerve, its cut face and the annulus by the mm before the nerve's cut end.
END_FADE_MM = 4.0

FRAME_COLOUR = (0.2, 0.25, 0.3)


class Graph:
    """Adds named, labelled, framed nodes to a node tree, so the script reads like the graph."""

    def __init__(self, tree):
        self.tree, self.frame = tree, None

    def section(self, label):
        self.frame = self.tree.nodes.new('NodeFrame')
        self.frame.name = self.frame.label = label
        self.frame.label_size = 16
        return self.frame

    def add(self, kind, label, at, **props):
        node = self.tree.nodes.new(kind)
        node.name = node.label = label
        for key, value in props.items():
            setattr(node, key, value)
        node.parent = self.frame
        node.location_absolute = at
        return node

    def math(self, op, label, at, a=None, b=None, c=None):
        node = self.add('ShaderNodeMath', label, at, operation=op)
        for socket, value in zip(node.inputs, (a, b, c)):
            self.feed(socket, value)
        return node.outputs[0]

    def value(self, label, at, number):
        node = self.add('ShaderNodeValue', label, at)
        node.outputs[0].default_value = number
        return node.outputs[0]

    def feed(self, socket, value):
        if value is None:
            return
        if isinstance(value, bpy.types.NodeSocket):
            self.tree.links.new(value, socket)
        else:
            socket.default_value = value


def remap_constants(iris):
    """What the browser reads off the GLB: the iris front's root and the margin's roll, from the
    subdivided mesh (the GLB's vertices), before any dilation is added."""
    depsgraph = bpy.context.evaluated_depsgraph_get()
    mesh = iris.evaluated_get(depsgraph).to_mesh()
    co = np.array([v.co for v in mesh.vertices])
    front = sorted({v for p in mesh.polygons if p.material_index == 0 for v in p.vertices})
    iris.evaluated_get(depsgraph).to_mesh_clear()
    radius = np.hypot(co[:, 0], co[:, 1])
    root = float(radius[front].max())  # irisRootRadius.ts
    rim = radius < IRIS_MARGIN_FIT_MM  # fitIrisMargin.ts: an algebraic circle fit of the rim's section
    r, z = radius[rim], co[rim, 2]
    (cr, cz, c), *_ = np.linalg.lstsq(np.c_[2 * r, 2 * z, np.ones_like(r)], r * r + z * z, rcond=None)
    tube = math.sqrt(c + cr * cr + cz * cz)
    lo, hi = IRIS_PHOTO_SPAN_MM
    collarette = PUPIL_RADIUS_REST_MM + (IRIS_COLLARETTE_OUTER_MM - lo) / (hi - lo) * (root - PUPIL_RADIUS_REST_MM)
    join = PUPIL_RADIUS_REST_MM + tube * (1 + ROLL_JOIN_COS)
    print(f'iris root {root:.4f} mm, roll tube {tube:.4f} mm (waist {cr - tube:.4f}), collarette {collarette:.4f} mm')
    return dict(root=root, collarette=collarette, join=join, blend=ROLL_BLEND_TUBES * tube, tube=tube, roll_z=cz, centre=cr)


def wrap_lip(k):
    """createIrisDraw.ts: the back's faces round the margin above the roll's centre take the front's
    material, so the photo wraps down to the waist; a face moves only whole, every corner above."""
    for name in ('iris', 'iris ·half'):
        mesh = bpy.data.objects[name].data
        lip = lambda v: mesh.vertices[v].co.z > k['roll_z'] and math.hypot(*mesh.vertices[v].co.xy) < k['centre']
        for poly in mesh.polygons:
            if poly.material_index == 1 and all(lip(v) for v in poly.vertices):
                poly.material_index = 0


def pupil_edge_ring():
    """iris.wesl pupilEdge: the edge's reach (mm) round the pupil, baked at PUPIL_EDGE_SAMPLES columns
    for the dilation group to read linearly; the ring's cubic B-spline, two taps half a column apart."""
    src = image(IRIS_MAP)
    width, height = src.size
    rows = int(width / PUPIL_EDGE_COLUMNS)  # a cell is square, as a mip texel is
    top = np.array(src.pixels[:]).reshape(height, width, 4)[height - rows:, :, :3]  # stored bottom-up
    linear = np.where(top <= 0.04045, top / 12.92, ((top + 0.055) / 1.055) ** 2.4)
    ring = linear.reshape(rows, int(PUPIL_EDGE_COLUMNS), rows, 3).mean(axis=(0, 2)) @ np.array(LUMINANCE_WEIGHTS)
    print(f'pupil edge ring: luminance mean {ring.mean():.4f}, 2 sd {2 * ring.std():.4f}')
    assert abs(ring.mean() - PUPIL_EDGE_LUMINANCE_MEAN) < 0.002 and abs(2 * ring.std() - PUPIL_EDGE_LUMINANCE_SPAN) < 0.004

    def reach(column):
        start = np.floor(column - 0.5)
        f = column - 0.5 - start
        weights = np.array([(1 - f) ** 3, 4 - 6 * f**2 + 3 * f**3, 1 + 3 * f + 3 * f**2 - 3 * f**3, f**3]) / 6
        texels = [ring[(start + offset).astype(int) % len(ring)] for offset in (-1, 0, 1, 2)]
        lum = sum(w * t for w, t in zip(weights, texels))
        return PUPIL_EDGE_REACH_MM * np.clip((lum - PUPIL_EDGE_LUMINANCE_MEAN) / PUPIL_EDGE_LUMINANCE_SPAN, -1, 1)

    column = (np.arange(PUPIL_EDGE_SAMPLES) + 0.5) / PUPIL_EDGE_SAMPLES * PUPIL_EDGE_COLUMNS
    baked = 0.5 * (reach(column + 0.5) + reach(column - 0.5))
    img = bpy.data.images.new('pupil edge reach (mm)', PUPIL_EDGE_SAMPLES, 1, float_buffer=True, is_data=True)
    img.pixels = np.c_[baked, baked, baked, np.ones_like(baked)].ravel().tolist()
    img.pack()
    return img


def dilation_group(k, ring_image):
    """Geometry nodes: tissue at rest radius r0 moves to r with r^2 + w(r) (R0^2 - P^2) = r0^2, the
    browser's irisRestRadius solved forward by bisection; the root stays put. On the roll the pupil's
    edge then moves it in by the ring's reach (vertexIris.wesl)."""
    tree = bpy.data.node_groups.new('Pupil dilation', 'GeometryNodeTree')
    tree.interface.new_socket('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry')
    pupil_in = tree.interface.new_socket('Pupil radius (mm)', in_out='INPUT', socket_type='NodeSocketFloat')
    pupil_in.default_value, pupil_in.min_value, pupil_in.max_value = PUPIL_RADIUS_REST_MM, PUPIL_RADIUS_MIN_MM, PUPIL_RADIUS_MAX_MM
    tree.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')
    g = Graph(tree)
    group_in = g.add('NodeGroupInput', 'Group Input', (-1700, 0))
    group_out = g.add('NodeGroupOutput', 'Group Output', (1500, 0))

    g.section('Remap for this pupil (pupilRemap.ts); values set by whole_eye.py')
    rest = g.value('Rest pupil R0 (mm)', (-1400, 500), PUPIL_RADIUS_REST_MM)
    root = g.value('Iris root (mm)', (-1400, 400), k['root'])
    collarette = g.value('Collarette (mm)', (-1400, 300), k['collarette'])
    clamp = g.add('ShaderNodeClamp', 'Pupil P, clamped', (-1400, 200))
    clamp.inputs['Min'].default_value, clamp.inputs['Max'].default_value = PUPIL_RADIUS_MIN_MM, PUPIL_RADIUS_MAX_MM
    g.feed(clamp.inputs['Value'], group_in.outputs['Pupil radius (mm)'])
    pupil = clamp.outputs[0]
    rest_sq = g.math('POWER', 'R0²', (-1200, 500), rest, 2)
    pupil_sq = g.math('POWER', 'P²', (-1200, 300), pupil, 2)
    shift = g.math('SUBTRACT', 'D = R0² − P²', (-1000, 400), rest_sq, pupil_sq)
    collarette_sq = g.math('POWER', 'Collarette²', (-1000, 250), collarette, 2)
    hold = g.math('SQRT', 'Hold radius', (-650, 250), g.math('SUBTRACT', 'Collarette² − D', (-820, 250), collarette_sq, shift))

    g.section('Rest radius r0, kept for the iris texture')
    position = g.add('GeometryNodeInputPosition', 'Position', (-1400, -200))
    flat = g.add('ShaderNodeVectorMath', 'Drop z', (-1200, -200), operation='MULTIPLY')
    g.feed(flat.inputs[0], position.outputs[0])
    flat.inputs[1].default_value = (1, 1, 0)
    length = g.add('ShaderNodeVectorMath', 'r0', (-1000, -200), operation='LENGTH')
    g.feed(length.inputs[0], flat.outputs[0])
    r0 = length.outputs['Value']
    r0_sq = g.math('POWER', 'r0²', (-800, -200), r0, 2)
    store = g.add('GeometryNodeStoreNamedAttribute', 'Store rest radius', (-1000, 100), data_type='FLOAT', domain='POINT')
    store.inputs['Name'].default_value = 'rest_radius_mm'
    g.feed(store.inputs['Geometry'], group_in.outputs[0])
    g.feed(store.inputs['Value'], r0)

    g.section('Forward area-preserving map: bisect r² + w(r)·D = r0², w = 1 − smoothstep(hold, root, r)')
    start = g.add('GeometryNodeRepeatInput', 'Bisection', (-500, 0))
    end = g.add('GeometryNodeRepeatOutput', 'Bisection end', (500, 0))
    start.pair_with_output(end)
    end.repeat_items.new('FLOAT', 'Lo')
    end.repeat_items.new('FLOAT', 'Hi')
    start.inputs['Iterations'].default_value = BISECTION_STEPS
    g.feed(start.inputs['Geometry'], store.outputs[0])
    start.inputs['Lo'].default_value = 0.0
    g.feed(start.inputs['Hi'], g.math('MAXIMUM', 'Hi = max(r0, root)', (-650, -100), r0, root))
    mid = g.math('MULTIPLY', 'Mid', (-150, -150), g.math('ADD', 'Lo + Hi', (-320, -150), start.outputs['Lo'], start.outputs['Hi']), 0.5)
    weight = g.add('ShaderNodeMapRange', 'w(Mid)', (0, -300), interpolation_type='SMOOTHSTEP')
    g.feed(weight.inputs['Value'], mid)
    g.feed(weight.inputs['From Min'], hold)
    g.feed(weight.inputs['From Max'], root)
    weight.inputs['To Min'].default_value, weight.inputs['To Max'].default_value = 1.0, 0.0
    rest_at_mid = g.math('MULTIPLY_ADD', 'Rest² at Mid', (170, -250), weight.outputs[0], shift, g.math('POWER', 'Mid²', (0, -150), mid, 2))
    below = g.add('FunctionNodeCompare', 'Rest² < r0²', (170, -100), data_type='FLOAT', operation='LESS_THAN')
    g.feed(below.inputs['A'], rest_at_mid)
    g.feed(below.inputs['B'], r0_sq)
    for name, y, false, true in (('Lo', 100, start.outputs['Lo'], mid), ('Hi', -20, mid, start.outputs['Hi'])):
        switch = g.add('GeometryNodeSwitch', f'Next {name}', (340, y), input_type='FLOAT')
        g.feed(switch.inputs['Switch'], below.outputs[0])
        g.feed(switch.inputs['False'], false)
        g.feed(switch.inputs['True'], true)
        g.feed(end.inputs[name], switch.outputs[0])
    g.feed(end.inputs['Geometry'], start.outputs['Geometry'])
    r_area = g.math('MULTIPLY', 'r (area map)', (800, -150), g.math('ADD', 'Lo + Hi ', (650, -150), end.outputs['Lo'], end.outputs['Hi']), 0.5)

    g.section('The margin roll rides rigidly with the pupil')
    r_rigid = g.math('ADD', 'r (rigid) = r0 + P − R0', (800, -400), r0, g.math('SUBTRACT', 'P − R0', (650, -400), pupil, rest))
    handover = g.add('ShaderNodeMapRange', 'Roll → area map', (800, -600), interpolation_type='SMOOTHSTEP')
    g.feed(handover.inputs['Value'], r0)
    handover.inputs['From Min'].default_value = k['join']
    handover.inputs['From Max'].default_value = k['join'] + k['blend']
    mix = g.add('ShaderNodeMix', 'r', (1000, -300), data_type='FLOAT')
    g.feed(mix.inputs['Factor'], handover.outputs[0])
    g.feed(mix.inputs['A'], r_rigid)
    g.feed(mix.inputs['B'], r_area)

    g.section('The pupil edge (optics.wesl pupilEdgeShift): the ring reaches in, whole at the waist, none at the join')
    xy = g.add('ShaderNodeSeparateXYZ', 'x y', (800, -800))
    g.feed(xy.inputs[0], position.outputs[0])
    u = g.math('FRACT', 'u', (1150, -800), g.math('MULTIPLY', '−angle / 2π', (1000, -800), g.math('ARCTAN2', 'Angle', (950, -900), xy.outputs['Y'], xy.outputs['X']), -1 / (2 * math.pi)))
    uv = g.add('ShaderNodeCombineXYZ', 'Ring uv', (1300, -800))
    g.feed(uv.inputs['X'], u)
    uv.inputs['Y'].default_value = 0.5
    ring = g.add('GeometryNodeImageTexture', 'Reach (mm)', (1450, -800), interpolation='Linear', extension='REPEAT')
    ring.inputs['Image'].default_value = ring_image
    g.feed(ring.inputs['Vector'], uv.outputs[0])
    share = g.add('ShaderNodeMapRange', 'Share: 0 at the join, 1 at the waist', (1300, -600))
    g.feed(share.inputs['Value'], mix.outputs['Result'])
    g.feed(share.inputs['From Min'], g.math('ADD', 'Join = P + tube (1 + cos)', (1150, -650), pupil, k['tube'] * (1 + ROLL_JOIN_COS)))
    g.feed(share.inputs['From Max'], pupil)
    edged = g.math('SUBTRACT', 'r − reach · share', (1650, -600), mix.outputs['Result'], g.math('MULTIPLY', 'reach · share', (1500, -650), ring.outputs['Color'], share.outputs[0]))

    g.section('Move radially')
    scale = g.math('DIVIDE', 'r / r0', (1150, -300), edged, r0)
    radial = g.add('ShaderNodeCombineXYZ', 'Radial scale', (1150, -450))
    g.feed(radial.inputs['X'], scale)
    g.feed(radial.inputs['Y'], scale)
    radial.inputs['Z'].default_value = 1.0
    moved = g.add('ShaderNodeVectorMath', 'Moved', (1300, -350), operation='MULTIPLY')
    g.feed(moved.inputs[0], position.outputs[0])
    g.feed(moved.inputs[1], radial.outputs[0])
    set_position = g.add('GeometryNodeSetPosition', 'Set Position', (1300, 0))
    g.feed(set_position.inputs['Geometry'], end.outputs['Geometry'])
    g.feed(set_position.inputs['Position'], moved.outputs[0])
    g.feed(group_out.inputs[0], set_position.outputs[0])
    return tree


def rest_radius(r, pupil, k):
    """irisRestRadius.ts, for the build's self-check."""
    shift = PUPIL_RADIUS_REST_MM**2 - pupil**2
    hold = math.sqrt(k['collarette'] ** 2 - shift)
    along = min(1.0, max(0.0, (max(r, pupil) - hold) / (k['root'] - hold)))
    return math.sqrt(max(r, pupil) ** 2 + (1 - along * along * (3 - 2 * along)) * shift)


def set_pupil(obj, radius_mm):
    modifier = obj.modifiers['Pupil dilation']
    socket = modifier.node_group.interface.items_tree['Pupil radius (mm)'].identifier
    getattr(modifier.properties.inputs, socket).value = radius_mm
    obj.update_tag()


def check_dilation(iris, k):
    """Each moved vertex past the roll must map back to where it sat at rest under the TS map."""
    for pupil in (PUPIL_RADIUS_MIN_MM, PUPIL_RADIUS_MAX_MM):
        set_pupil(iris, pupil)
        depsgraph = bpy.context.evaluated_depsgraph_get()
        mesh = iris.evaluated_get(depsgraph).to_mesh()
        co = np.array([v.co for v in mesh.vertices])
        rest = np.array([d.value for d in mesh.attributes['rest_radius_mm'].data])
        iris.evaluated_get(depsgraph).to_mesh_clear()
        r = np.hypot(co[:, 0], co[:, 1])
        band = rest > k['join'] + k['blend']
        miss = max(abs(rest_radius(a, pupil, k) - b) for a, b in zip(r[band], rest[band]))
        print(f'dilation check, pupil {pupil} mm: pupil edge at {r.min():.4f} mm, remap misses the TS map by {miss * 1e6:.1f} nm at most')
        assert miss < 1e-4
    set_pupil(iris, PUPIL_RADIUS_REST_MM)


def image(path):
    img = bpy.data.images.load(str(path), check_existing=True)
    img.alpha_mode = 'CHANNEL_PACKED'  # alpha is relief data: never premultiply the colour with it
    return img


def object_position(g, at):
    """The shading point in the eye frame (object space), split into x y z."""
    coords = g.add('ShaderNodeTexCoord', 'Eye-frame position', at)
    xyz = g.add('ShaderNodeSeparateXYZ', 'x y z', (at[0] + 180, at[1]))
    g.feed(xyz.inputs[0], coords.outputs['Object'])
    return xyz


def disc_uv(g, position, at):
    """A point's uv in the sclera's disc map: radius = polar angle about the globe centre / 2 pi
    (sclera.wesl), v flipped."""
    offset = vector(g, 'SUBTRACT', 'From globe centre', at, position, EYE_CENTRE_MM)
    xyz = g.add('ShaderNodeSeparateXYZ', 'dx dy dz', (at[0] + 200, at[1]))
    g.feed(xyz.inputs[0], offset)
    x0, y0 = at[0] + 550, at[1]
    across = g.math('SQRT', 'Across', (x0, y0 + 100), g.math('MULTIPLY_ADD', 'dx² + dy²', (x0 - 170, y0 + 100), xyz.outputs['X'], xyz.outputs['X'], g.math('POWER', 'dy²', (x0 - 170, y0 + 250), xyz.outputs['Y'], 2)))
    polar = g.math('ARCTAN2', 'Polar angle', (x0, y0 - 50), across, xyz.outputs['Z'])
    per_mm = g.math('DIVIDE', 'Angle / (2π · across)', (x0 + 170, y0), polar, g.math('MULTIPLY', '2π · across', (x0 + 170, y0 + 150), across, 2 * math.pi))
    u = g.math('MULTIPLY_ADD', 'u', (x0 + 350, y0 + 50), per_mm, xyz.outputs['X'], 0.5)
    v = g.math('MULTIPLY_ADD', 'v', (x0 + 350, y0 - 100), g.math('MULTIPLY', '−dy', (x0 + 170, y0 - 150), xyz.outputs['Y'], -1), per_mm, 0.5)
    uv = g.add('ShaderNodeCombineXYZ', 'Disc uv', (x0 + 500, y0))
    g.feed(uv.inputs['X'], u)
    g.feed(uv.inputs['Y'], v)
    return uv.outputs[0]


def sclera_surface_group():
    """The sclera's shading, shared by its own material and the cornea's limbal band: as sclera.wesl,
    the superficial vessels read at the point, filtering by their blood and raising the bump, over the
    deep albedo read further along the view ray refracted into the membrane; the membrane's slant tint. Blender has no mip read, so its bump is the cubic-filtered alpha, sharper than the
    browser's levelled one."""
    tree = bpy.data.node_groups.new('Sclera surface', 'ShaderNodeTree')
    tree.interface.new_socket('Shader', in_out='OUTPUT', socket_type='NodeSocketShader')
    g = Graph(tree)
    g.section('The deep vessels\' point: P + along · fade · (membrane − top depth) / down (scleraDeepPoint)')
    coords = g.add('ShaderNodeTexCoord', 'Eye-frame position', (-1900, 400))
    geometry = g.add('ShaderNodeNewGeometry', 'Geometry', (-1900, 150))

    def to_eye(label, at, socket, kind):
        node = g.add('ShaderNodeVectorTransform', label, at, vector_type=kind, convert_from='WORLD', convert_to='OBJECT')
        g.feed(node.inputs[0], socket)
        return node.outputs[0]

    normal = vector(g, 'NORMALIZE', 'Normal (eye frame)', (-1500, 100), to_eye('Normal to eye frame', (-1700, 100), geometry.outputs['Normal'], 'NORMAL'))
    toward = vector(g, 'NORMALIZE', 'To the camera', (-1500, 250), to_eye('Incoming to eye frame', (-1700, 250), geometry.outputs['Incoming'], 'VECTOR'))
    inside = vector(g, 'REFRACT', 'Into the membrane', (-1300, 200), vector(g, 'SCALE', 'View', (-1500, 400), toward, scale=-1.0), normal, scale=1 / CORNEA_INDEX)
    into = vector(g, 'DOT_PRODUCT', 'inside · n', (-1100, 300), inside, normal)
    critical_cos = math.sqrt(1 - 1 / CORNEA_INDEX ** 2)
    down = g.math('MAXIMUM', 'Down', (-900, 300), g.math('MULTIPLY', '−(inside · n)', (-1000, 400), into, -1), critical_cos)
    along = vector(g, 'SUBTRACT', 'Along', (-900, 150), inside, vector(g, 'SCALE', 'n (inside · n)', (-1100, 150), normal, scale=into))
    polar = g.math('ARCCOSINE', 'Polar angle', (-1100, 550), vector(g, 'DOT_PRODUCT', 'cos polar', (-1300, 550), vector(g, 'NORMALIZE', 'Off the globe centre', (-1500, 550), vector(g, 'SUBTRACT', 'From globe centre', (-1700, 550), coords.outputs['Object'], EYE_CENTRE_MM)), (0.0, 0.0, 1.0)))
    fade = smooth(g, 'Parallax fade', (-900, 550), polar, *(math.radians(d) for d in PARALLAX_FADE_DEG))
    reach = g.math('MULTIPLY', 'Shift per along', (-700, 450), fade, g.math('DIVIDE', '(membrane − top depth) / down', (-700, 300), MEMBRANE_MM - TOP_VESSELS_DEPTH_MM, down))
    deep_point = vector(g, 'ADD', 'Deep vessels\' point', (-500, 200), coords.outputs['Object'], vector(g, 'SCALE', 'Shift', (-700, 150), along, scale=reach))
    g.section('Disc map at the deep point (deep albedo) and at the point (the top vessels\' blood, the bump)')
    deep = g.add('ShaderNodeTexImage', 'sclera_disc.png', (900, 600), image=image(SCLERA_MAP), extension='EXTEND')
    g.feed(deep.inputs['Vector'], disc_uv(g, deep_point, (-300, 600)))
    over = g.add('ShaderNodeTexImage', 'sclera_disc.png (top vessels)', (900, 200), image=image(SCLERA_MAP), extension='EXTEND', interpolation='Cubic')
    g.feed(over.inputs['Vector'], disc_uv(g, coords.outputs['Object'], (-300, 200)))
    g.section('Albedo: deep · exp(−blood absorption · alpha · range / relief per blood − membrane tint)')
    relief = g.math('MULTIPLY', 'Relief (mm)', (1200, 100), over.outputs['Alpha'], SCLERA_RELIEF_RANGE_MM)
    blood = g.math('MULTIPLY', '−Blood (mm)', (1400, 300), relief, -1 / SCLERA_RELIEF_PER_BLOOD)
    cos_out = g.math('MAXIMUM', 'cos outside', (1200, -100), vector(g, 'DOT_PRODUCT', 'n · to camera', (1000, -100), normal, toward), 0.0)
    sin_in2 = g.math('MULTIPLY', 'sin² inside', (1400, -100), g.math('MULTIPLY_ADD', '1 − cos²', (1300, -250), cos_out, g.math('MULTIPLY', '−cos', (1200, -250), cos_out, -1), 1.0), 1 / CORNEA_INDEX ** 2)
    cos_in = g.math('SQRT', 'cos inside', (1600, -100), g.math('SUBTRACT', '1 − sin²', (1500, -100), 1.0, sin_in2))
    slant = g.math('MULTIPLY_ADD', '−2 membrane (1/cos − 1)', (1800, -100), g.math('DIVIDE', '1/cos', (1700, -250), 1.0, cos_in), -2 * MEMBRANE_MM, 2 * MEMBRANE_MM)
    filtered = g.add('ShaderNodeCombineColor', 'Filter', (2200, 300))
    for k, (name, vessel, tissue) in enumerate(zip(('Red', 'Green', 'Blue'), SCLERA_VESSEL_ABSORPTION, SCLERA_ABSORPTION)):
        exponent = g.math('MULTIPLY_ADD', f'{name} exponent', (2000, 450 - 150 * k), blood, vessel, g.math('MULTIPLY', f'{name} tint', (1900, 400 - 150 * k), slant, 0.1 * tissue))
        g.feed(filtered.inputs[name], g.math('EXPONENT', f'{name} through', (2100, 450 - 150 * k), exponent))
    albedo = vector(g, 'MULTIPLY', 'Albedo', (2400, 500), deep.outputs['Color'], filtered.outputs[0])
    bsdf = collagen(g, 'Sclera', (2600, 300), albedo, relief)
    out = g.add('NodeGroupOutput', 'Group Output', (3100, 300))
    g.feed(out.inputs[0], bsdf.outputs[0])
    return tree


def collagen(g, label, at, albedo, relief_mm):
    """An albedo and a relief (mm) over the sclera's scattering: the sclera, and the dura of the
    nerve's sheath, the same dense collagen and continuous with it [S], so its foot shows no seam."""
    bump = g.add('ShaderNodeBump', f'{label} relief', (at[0], at[1] - 200))
    bump.inputs['Distance'].default_value = 1.0  # height is in mm, 1 unit
    g.feed(bump.inputs['Height'], relief_mm)
    bsdf = g.add('ShaderNodeBsdfPrincipled', label, (at[0] + 250, at[1]), subsurface_method='BURLEY')
    g.feed(bsdf.inputs['Base Color'], albedo)
    g.feed(bsdf.inputs['Normal'], bump.outputs[0])
    bsdf.inputs['Subsurface Weight'].default_value = 1.0
    bsdf.inputs['Subsurface Radius'].default_value = SCLERA_DIFFUSION_MM
    bsdf.inputs['Subsurface Scale'].default_value = 1.0
    bsdf.inputs['Roughness'].default_value = SCLERA_ROUGHNESS
    bsdf.inputs['IOR'].default_value = TEAR_INDEX
    return bsdf


def nerve_sheath_material():
    """The optic nerve's dura: nerve_sheath.png placed by position through its chart (nerveSheathChart.py,
    numbers from nerve_sheath.json), as nerveSheathFragment.wesl reads it; shaded as the sclera (collagen)."""
    chart = json.loads(SHEATH_CHART.read_text())
    axis, ref = np.array(chart['axis']), np.array(chart['reference'])
    v0, v1 = chart['vRangeMm']
    mat, g, surface = material('optic nerve sheath')
    g.section('Chart: u = angle round the axis / 2π + 0.5, v from t − ρ (along, off the axis); Blender v runs up')
    coords = g.add('ShaderNodeTexCoord', 'Eye-frame position', (-1500, 100))
    d = vector(g, 'SUBTRACT', 'From the axis origin', (-1300, 100), coords.outputs['Object'], tuple(chart['originMm']))
    t = vector(g, 'DOT_PRODUCT', 't', (-1100, 250), d, tuple(axis))
    q = vector(g, 'SUBTRACT', 'Off the axis', (-900, 100), d, vector(g, 'SCALE', 't · axis', (-1100, 100), tuple(axis), scale=t))
    rho = vector(g, 'LENGTH', 'ρ', (-700, 250), q)
    across = vector(g, 'DOT_PRODUCT', 'Along the reference', (-700, 100), q, tuple(ref))
    up = vector(g, 'DOT_PRODUCT', 'Across it', (-700, -50), q, tuple(np.cross(axis, ref)))
    u = g.math('MULTIPLY_ADD', 'u', (-300, 100), g.math('ARCTAN2', 'Angle', (-500, 100), up, across), 1 / (2 * math.pi), 0.5)
    v = g.math('MULTIPLY', 'v (up)', (-300, 250), g.math('ADD', 'v1 − (t − ρ)', (-500, 250), g.math('SUBTRACT', 'ρ − t', (-500, 400), rho, t), v1), 1 / (v1 - v0))
    uv = g.add('ShaderNodeCombineXYZ', 'Sheath uv', (-100, 150))
    g.feed(uv.inputs['X'], u)
    g.feed(uv.inputs['Y'], v)
    g.section('Albedo, fibre and vessel relief, the sclera\'s scattering')
    tex = g.add('ShaderNodeTexImage', SHEATH_MAP.name, (100, 100), image=image(SHEATH_MAP), extension='REPEAT')
    g.feed(tex.inputs['Vector'], uv.outputs[0])
    bsdf = collagen(g, 'Dura', (400, 100), tex.outputs['Color'],
                    g.math('MULTIPLY', 'Relief (mm)', (400, 50), tex.outputs['Alpha'], chart['reliefRangeMm']))
    g.section('Roughness: the sclera\'s wet sheen at the foot, the dura\'s matte up the nerve (by distance from the globe centre)')
    radius = vector(g, 'LENGTH', 'From the globe centre (mm)', (100, -350), vector(g, 'SUBTRACT', 'Off the globe centre', (-100, -350), coords.outputs['Object'], EYE_CENTRE_MM))
    dry = g.add('ShaderNodeMapRange', 'Drying', (300, -350), interpolation_type='SMOOTHSTEP')
    g.feed(dry.inputs['Value'], radius)
    for name, value in (('From Min', chart['dryMm'][0]), ('From Max', chart['dryMm'][1]), ('To Min', SCLERA_ROUGHNESS), ('To Max', chart['duraRoughness'])):
        dry.inputs[name].default_value = value
    g.feed(bsdf.inputs['Roughness'], dry.outputs['Result'])
    g.frame = None
    g.feed(surface, end_fade(g, (700, 0), bsdf.outputs[0], nerve_end_mm(g, (500, 300), coords.outputs['Object'])))


def smoothstep(lo, hi, x):
    t = np.clip((np.asarray(x, dtype=float) - lo) / (hi - lo), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def muscle_fibre_frames():
    """What the browser does per muscle vertex of the subdivided mesh the GLB carries: the point attributes
    `fibre_mm` = (mm along from the insertion, signed mm from the belly–tendon junction, as muscleFibreFrames.ts;
    mm to the muscle's far end, as muscleFarEndMm.ts) and `melt`, and the insertion moved into the sclera, both as tendonMelt.ts. The browser melts the GLB's own
    vertices, so the Subdivision is applied first (the GLB is already written): a melted cage comes out of
    Catmull-Clark rounded and proud of the globe. The section's halves take their muscle's UVs, then the
    frame, melt and melted shape of its nearest vertex."""
    foot_of = surface_foot_finder(bpy.data.objects['outer shell'])
    for obj in [o for o in bpy.data.objects if o.type == 'MESH' and o.data.materials.find('extraocular tendon') >= 0 and o.data.uv_layers]:
        mesh, n = obj.data, len(obj.data.vertices)
        uv, loop_vertex = loop_uvs(mesh)
        half = bpy.data.objects.get(obj.name + ' ·half')
        if half is not None:
            tree = KDTree(n)
            for i, v in enumerate(mesh.vertices):
                tree.insert(v.co, i)
            tree.balance()
            index = np.array([tree.find(v.co)[1] for v in half.data.vertices])
            faces = {frozenset(p.vertices): p for p in mesh.polygons}
            half_uv = half.data.uv_layers.new(name='UVMap')
            for poly in half.data.polygons:
                whole_face = faces[frozenset(index[list(poly.vertices)].tolist())]
                uv_of = {loop_vertex[k]: tuple(uv[k]) for k in whole_face.loop_indices}
                for k, v in zip(poly.loop_indices, poly.vertices):
                    half_uv.data[k].uv = uv_of[index[v]]
        co, normals = vertex_arrays(apply_subdivision(obj))
        along, junction, turns = fibre_along(obj.data, co)
        melt, melted, melted_normals = tendon_melt(foot_of, co, normals, along, along - junction, turns)
        frame = np.c_[along, along - junction, along.max() - along]
        print(f'{obj.name}: belly from {junction:.1f} mm, melt up to {melt.max():.2f} on {np.count_nonzero(melt)} vertices')
        set_melted(obj.data, frame, melt, melted, melted_normals)
        if half is None:
            continue
        half_co, half_normals = vertex_arrays(apply_subdivision(half))
        tree = KDTree(len(co))
        for i, p in enumerate(co):
            tree.insert(p, i)
        tree.balance()
        index = np.array([tree.find(p)[1] for p in half_co])
        moved = melt[index] > 0
        half_normals[moved] = melted_normals[index][moved]
        set_melted(half.data, frame[index], melt[index], half_co + (melted - co)[index], half_normals)


def fibre_along(mesh, co):
    """muscleFibreFrames.ts per vertex: mm along from the insertion, the junction's mm along (the belly slot's
    lowest u; none: past the end) and turns round the section (v). The centreline is the centroid per 1/48 of
    u of the GLB's vertices (one per material, vertex and uv), extended past its end bins."""
    uv, loop_vertex = loop_uvs(mesh)
    material, loop_face = np.zeros(len(mesh.polygons), dtype=int), np.zeros(len(mesh.loops), dtype=int)
    mesh.polygons.foreach_get('material_index', material)
    for i, poly in enumerate(mesh.polygons):
        loop_face[poly.loop_start : poly.loop_start + poly.loop_total] = i
    glb = np.unique(np.c_[material[loop_face], loop_vertex, uv], axis=0)
    vertex, u = glb[:, 1].astype(int), glb[:, 2]
    bins = np.minimum(CENTRELINE_BINS - 1, np.floor(u * CENTRELINE_BINS))
    filled = np.unique(bins)
    centres = np.array([co[vertex[bins == b]].mean(axis=0) for b in filled])
    centre_u = np.array([u[bins == b].mean() for b in filled])
    arc = np.r_[0, np.cumsum(np.linalg.norm(np.diff(centres, axis=0), axis=1))]

    def raw(x):
        i = np.searchsorted(centre_u[1:-1], x)
        return arc[i] + (x - centre_u[i]) / (centre_u[i + 1] - centre_u[i]) * (arc[i + 1] - arc[i])

    belly_u = u[glb[:, 0] == mesh.materials.find('extraocular muscle')]
    junction = raw(belly_u.min()) - raw(0.0) if len(belly_u) else raw(1.0) - raw(0.0) + 1000.0
    dense_u, turns = np.zeros(len(co)), np.zeros(len(co))
    dense_u[loop_vertex], turns[loop_vertex] = uv[:, 0], uv[:, 1]
    return raw(dense_u) - raw(0.0), junction, turns


def loop_uvs(mesh):
    uv = np.zeros(2 * len(mesh.loops))
    mesh.uv_layers['UVMap'].data.foreach_get('uv', uv)
    loop_vertex = np.zeros(len(mesh.loops), dtype=int)
    mesh.loops.foreach_get('vertex_index', loop_vertex)
    return uv.reshape(-1, 2), loop_vertex


def apply_subdivision(obj):
    """Swaps obj's cage for its subdivided mesh (the cage's vertices first) and drops the modifier."""
    cage, name = obj.data, obj.data.name
    depsgraph = bpy.context.evaluated_depsgraph_get()  # updated: a half's UV map was just added to its cage
    dense = bpy.data.meshes.new_from_object(obj.evaluated_get(depsgraph), preserve_all_data_layers=True, depsgraph=depsgraph)
    obj.modifiers.remove(obj.modifiers['Subdivision'])
    obj.data = dense
    bpy.data.meshes.remove(cage)
    dense.name = name
    return dense


def vertex_arrays(mesh):
    co, normals = np.zeros(3 * len(mesh.vertices)), np.zeros(3 * len(mesh.vertices))
    mesh.vertices.foreach_get('co', co)
    mesh.vertex_normals.foreach_get('vector', normals)
    return co.reshape(-1, 3), normals.reshape(-1, 3)


def surface_foot_finder(obj):
    """surfaceFootFinder.ts: the point of obj's evaluated surface nearest a query within REACH_MM (or None),
    with the vertex normals blended there; the face normal would facet the melted tendon's shading."""
    evaluated = obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
    mesh = evaluated.to_mesh()
    co, normals = vertex_arrays(mesh)
    tris = np.zeros(3 * len(mesh.loop_triangles), dtype=int)
    mesh.loop_triangles.foreach_get('vertices', tris)
    evaluated.to_mesh_clear()
    tris = tris.reshape(-1, 3)
    tree = BVHTree.FromPolygons(co.tolist(), tris.tolist(), all_triangles=True)

    def foot_of(point):
        foot, _, index, _ = tree.find_nearest(Vector(point), REACH_MM)
        if foot is None:
            return None
        a, b, c = co[tris[index]]
        e1, e2, p = b - a, c - a, np.array(foot) - a
        d11, d12, d22, p1, p2 = e1 @ e1, e1 @ e2, e2 @ e2, p @ e1, p @ e2
        v, w = np.array([d22 * p1 - d12 * p2, d11 * p2 - d12 * p1]) / (d11 * d22 - d12 * d12)
        normal = np.array([1 - v - w, v, w]) @ normals[tris[index]]
        return np.array(foot), normal / np.linalg.norm(normal)

    return foot_of


def tendon_melt(foot_of, co, normals, along, from_junction, turns):
    """tendonMelt.ts per vertex: the melt, a fusion ramp from the insertion, or the tendon's side edges
    wherever they lie, times its column's contact with the globe (the lowest gap under it per 0.5 mm along,
    interpolated between the bins either side); and the melted positions and normals, each vertex dropped
    along the sclera's normal under it by its melt, its normal turned to the sclera's."""
    side = smoothstep(SIDE_FROM, 1.0, np.abs(np.cos(2 * math.pi * turns))) * smoothstep(0.0, -EDGE_TENDON_MM, from_junction)
    fused = np.maximum(1 - smoothstep(0.0, np.minimum(FUSION_MM, along - from_junction), along), side)  # up to the belly at most
    heights, downs = np.full(len(co), math.inf), np.zeros_like(co)
    for i in np.flatnonzero(fused > 0):
        foot = foot_of(co[i])
        if foot is not None:
            downs[i] = foot[1]
            heights[i] = (co[i] - foot[0]) @ foot[1]
    column = np.floor(np.minimum(turns, 1 - turns) * 2 * COLUMNS + 0.75)  # Math.round(x + 0.25): off the half-steps v lies on
    gaps = {}
    for c, b, h in zip(column, np.floor(along / GAP_BIN_MM), heights):
        if h < math.inf:
            gaps[c, b] = min(gaps.get((c, b), math.inf), h)
    melt, co, normals = np.zeros(len(co)), co.copy(), normals.copy()
    for i in np.flatnonzero(heights < math.inf):
        at = along[i] / GAP_BIN_MM - 0.5
        before, after = (gaps.get((column[i], b)) for b in (math.floor(at), math.floor(at) + 1))
        before, after = before if before is not None else after, after if after is not None else before
        melt[i] = fused[i] * (1 - smoothstep(*GAP_MM, before + (after - before) * (at - math.floor(at))))
        facing = -1.0 if normals[i] @ downs[i] < UNDERSIDE_FACING else 1.0
        moved = melt[i] if facing > 0 else min(1.0, UNDERSIDE_HASTE * melt[i])
        lift = 2 * smoothstep(0.0, LIFT_RISE_MM, along[i]) - 1 if facing > 0 else -1.0
        co[i] -= downs[i] * (heights[i] - lift * LIFT_MM) * moved
        normal = normals[i] + (facing * downs[i] - normals[i]) * moved
        normals[i] = normal / np.linalg.norm(normal)
    return melt, co, normals


def set_melted(mesh, frame, melt, co, normals):
    mesh.vertices.foreach_set('co', co.ravel())
    mesh.attributes.new('fibre_mm', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', frame.ravel())
    mesh.attributes.new('melt', 'FLOAT', 'POINT').data.foreach_set('value', melt)
    mesh.normals_split_custom_set_from_vertices(normals.tolist())
    mesh.update()


def sheath_wrinkles(g, turns, along, tendon):
    """muscleFragment.wesl's wrinkle sets (acrossWrinkles, leaningWrinkles, creaseAt) in nodes. The noise has no
    gradient node, so each set's slope across its lines is a finite step (the browser's is analytic, both ways);
    the floor is not widened per pixel and nothing fades (Cycles filters by sampling). Returns the pushed turns and
    along, the wrinkle relief for the tissue and for the film (mm), their crease darkness, and the shared nodes."""
    g.section('Sheath wrinkles: zero lines of value noise at three scales, pushing the fibres they cross')
    position = g.add('ShaderNodeTexCoord', 'Eye-frame position', (-6600, -1500))
    wave = g.add('ShaderNodeGroup', 'Sheath wave', (-6200, -1500), node_tree=value_noise_group(3))
    g.feed(wave.inputs[0], vector(g, 'ADD', 'position / 2.5 mm + 17', (-6350, -1500), vector(g, 'SCALE', 'position / 2.5 mm', (-6500, -1500), position.outputs['Object'], scale=1 / SHEATH_WAVE_MM), 17.0))
    belly_share = g.math('SUBTRACT', '1 − tendon', (-6200, -1350), 1.0, tendon)
    bunch = lerp(g, 'Bunched by the sheath wave', (-6050, -1450), WRINKLE_BUNCH[0], WRINKLE_BUNCH[1], wave.outputs[0])
    wrinkled = g.math('MULTIPLY', 'Wrinkled = strength · bunch · belly', (-5900, -1400), belly_share, g.math('MULTIPLY', 'strength · bunch', (-6000, -1350), bunch, WRINKLE_STRENGTH))
    bunched = g.math('MULTIPLY_ADD', 'Along, shifted by the wave', (-5900, -1600), wave.outputs[0], BUNCH_SHIFT * SHEATH_WAVE_MM, g.math('SUBTRACT', 'along − ½ shift', (-6050, -1650), along, 0.5 * BUNCH_SHIFT * SHEATH_WAVE_MM))
    region_round = max(round(BELLY_ROUND_MM / DETAIL_SHIFT_MM), 1)
    region = noise(g, 'Region', (-5900, -1800), g.math('MULTIPLY', f'turns · {region_round}', (-6100, -1800), turns, float(region_round)), g.math('MULTIPLY_ADD', 'along / 3 mm + 23', (-6100, -1870), along, 1 / DETAIL_SHIFT_MM, 23.0), float(region_round))

    def crease(label, at, offset, rise, spacing_mm, depth, shown):
        """creaseAt: the distance to the zero line from |n − ½| over the slope across it, a V floor in a rounded
        trough; returns height, film height, darkness and the push away from the line (all in mm or shares)."""
        x, y = at
        floor_mm, trough_mm = CREASE_WIDTH * spacing_mm, CREST_WIDTH * spacing_mm
        steep = g.math('MAXIMUM', f'{label}: steepness', (x - 700, y - 70), g.math('ABSOLUTE', '|rise|', (x - 800, y - 70), rise), GRADIENT_FLOOR / spacing_mm)
        dist = g.math('DIVIDE', f'{label}: mm to the line', (x - 600, y), g.math('ABSOLUTE', '|n − ½|', (x - 700, y), offset), steep)
        vee = g.math('EXPONENT', f'{label}: V floor', (x - 400, y), g.math('MULTIPLY', '−d / floor', (x - 500, y), dist, -1 / floor_mm))
        trough = g.math('EXPONENT', f'{label}: trough', (x - 400, y - 70), g.math('MULTIPLY', '−(d / trough)²', (x - 500, y - 70), g.math('POWER', 'd²', (x - 600, y - 70), dist, 2.0), -1 / trough_mm ** 2))
        profile = g.math('MULTIPLY_ADD', f'{label}: profile', (x - 300, y), vee, 1 - CREST_SHARE, g.math('MULTIPLY', 'share · trough', (x - 350, y - 140), trough, CREST_SHARE))
        sunk = g.math('MULTIPLY', f'{label}: −depth · shown', (x - 300, y + 70), depth, g.math('MULTIPLY', '−shown', (x - 400, y + 70), shown, -1.0))
        height = g.math('MULTIPLY', f'{label} height (mm)', (x - 200, y), profile, sunk)
        film_height = g.math('MULTIPLY', f'{label} trough height (mm)', (x - 200, y - 70), trough, g.math('MULTIPLY', 'share · −depth', (x - 300, y - 210), sunk, CREST_SHARE))
        dark = g.math('MULTIPLY', f'{label} darkness', (x - 200, y - 140), height, -1 / WRINKLE_RELIEF_MM[0])
        away = g.math('DIVIDE', f'{label}: away from the line', (x - 500, y - 280), g.math('MULTIPLY', 'sign(n − ½) rise', (x - 600, y - 280), g.math('SIGN', 'sign', (x - 700, y - 280), offset), rise), steep)
        gather = g.math('MULTIPLY', f'{label}: gathered', (x - 300, y - 280), g.math('MULTIPLY', 'push · d', (x - 400, y - 330), dist, FIBRE_PUSH),
                        g.math('EXPONENT', 'exp(1 − d / trough)', (x - 400, y - 280), g.math('MULTIPLY_ADD', '1 − d / trough', (x - 500, y - 350), dist, -1 / trough_mm, 1.0)))
        push = g.math('MULTIPLY', f'{label} push (mm)', (x - 200, y - 280), g.math('MULTIPLY', 'gathered · away', (x - 250, y - 330), gather, away), shown)
        return height, film_height, dark, push, trough

    def across_set(label, y, spacing_mm, relief_mm, strength, seed):
        """acrossWrinkles: two octaves wandered along by a warp, shown in runs; slope by a step along."""
        cell_mm = ZERO_LINE_CELLS * spacing_mm
        warp_mm = WRINKLE_WARP_SPACINGS * spacing_mm
        warp_round = max(round(BELLY_ROUND_MM / warp_mm), 1)
        warp = noise(g, f'{label} warp', (-5500, y), g.math('MULTIPLY', f'turns · {warp_round}', (-5700, y), turns, float(warp_round)), g.math('MULTIPLY_ADD', 'along / warp cell + seed', (-5700, y - 70), bunched, 1 / warp_mm, seed), float(warp_round))
        wandered = g.math('MULTIPLY_ADD', f'{label} wandered (cells)', (-5200, y), g.math('MULTIPLY_ADD', 'along + wander (2 warp − 1)', (-5350, y - 70), warp, 2 * WRINKLE_WANDER * spacing_mm, g.math('SUBTRACT', 'along − wander', (-5500, y - 140), bunched, WRINKLE_WANDER * spacing_mm)), 1 / cell_mm, seed)
        line_round = max(round(BELLY_ROUND_MM / (WRINKLE_ELONGATION * cell_mm)), 1)
        fork_round = round(line_round * FORK_OCTAVE)
        x_line = g.math('MULTIPLY', f'turns · {line_round}', (-5200, y + 100), turns, float(line_round))
        x_fork = g.math('MULTIPLY', f'turns · {fork_round}', (-5200, y + 170), turns, float(fork_round))

        def value_at(step, dy):
            cells = g.math('ADD', f'+ {step:g} cell', (-5050, y + dy), wandered, step)
            coarse = noise(g, f'{label} coarse +{step:g}', (-4900, y + dy), x_line, cells, float(line_round))
            fork = noise(g, f'{label} fork +{step:g}', (-4900, y + dy - 80), x_fork, g.math('MULTIPLY', '· fork octave', (-5000, y + dy - 80), cells, FORK_OCTAVE), float(fork_round))
            return g.math('MULTIPLY', f'{label} value +{step:g}', (-4700, y + dy), g.math('MULTIPLY_ADD', 'coarse + w · fork', (-4800, y + dy), fork, FORK_WEIGHT, coarse), 1 / (1 + FORK_WEIGHT))
        value = value_at(0.0, 0)
        rise = g.math('DIVIDE', f'{label} slope along (per mm)', (-4550, y - 80), g.math('SUBTRACT', 'ahead − here', (-4600, y - 160), value_at(SLOPE_STEP_CELLS, -200), value), SLOPE_STEP_CELLS * cell_mm)
        shown = smooth(g, f'{label} shown', (-4550, y + 200), noise(g, f'{label} runs', (-4700, y + 200), x_line, g.math('MULTIPLY_ADD', 'wandered · cells + seed', (-4900, y + 250), wandered, ZERO_LINE_CELLS, seed), float(line_round)), WRINKLE_SHOWN[0], WRINKLE_SHOWN[1])
        depth = g.math('MULTIPLY', f'{label} depth · weight', (-4550, y + 120), wrinkled, relief_mm * strength)
        height, film_height, dark, push, trough = crease(label, (-3500, y), g.math('SUBTRACT', 'n − ½', (-4550, y), value, 0.5), rise, spacing_mm, depth, shown)
        kink = g.math('MULTIPLY', f'{label} kink (mm round)', (-3600, y - 420), g.math('MULTIPLY', 'trough · shown', (-3700, y - 470), trough, shown),
                      g.math('MULTIPLY', 'kink · weight', (-3700, y - 420), g.math('MULTIPLY_ADD', '2 warp − 1', (-3800, y - 420), warp, 2.0, -1.0), g.math('MULTIPLY', 'kink · wrinkled', (-3800, y - 500), wrinkled, FIBRE_KINK * spacing_mm * strength)))
        return height, film_height, dark, g.math('MULTIPLY', f'{label} push · weight', (-3600, y - 350), push, g.math('MULTIPLY', 'wrinkled · strength', (-3700, y - 350), wrinkled, strength)), kink

    def leaning_set(label, y, spacing_mm, lean, seed):
        """leaningWrinkles: one octave sheared off the fibres, shown in runs; slope by a step round."""
        cells_round = max(round(BELLY_ROUND_MM / (ZERO_LINE_CELLS * spacing_mm)), 1)
        cell_mm = BELLY_ROUND_MM / cells_round
        line_mm = WRINKLE_ELONGATION * cell_mm
        x = g.math('MULTIPLY_ADD', f'{label}: turns · cells − lean · along / cell', (-5200, y), turns, float(cells_round), g.math('MULTIPLY', '− lean · along / cell', (-5350, y), bunched, -lean / cell_mm))
        line_at = g.math('MULTIPLY_ADD', 'along / line + seed', (-5200, y - 70), bunched, 1 / line_mm, seed)
        value = noise(g, f'{label} value', (-4900, y), x, line_at, float(cells_round))
        ahead = noise(g, f'{label} value + step', (-4900, y - 150), g.math('ADD', '+ step', (-5050, y - 150), x, SLOPE_STEP_CELLS), line_at, float(cells_round))
        rise = g.math('DIVIDE', f'{label} slope round (per mm)', (-4550, y - 80), g.math('SUBTRACT', 'ahead − here', (-4650, y - 150), ahead, value), SLOPE_STEP_CELLS * cell_mm)
        shown = smooth(g, f'{label} shown', (-4550, y + 200), noise(g, f'{label} runs', (-4700, y + 200), x, g.math('ADD', '+ 37', (-4850, y + 250), line_at, 37.0), float(cells_round)), WRINKLE_SHOWN[0], WRINKLE_SHOWN[1])
        depth = g.math('MULTIPLY', f'{label} depth · weight', (-4550, y + 120), wrinkled, WRINKLE_RELIEF_MM[2] * CROSS_STRENGTH)
        height, film_height, dark, push, _ = crease(label, (-3500, y), g.math('SUBTRACT', 'n − ½', (-4550, y), value, 0.5), rise, spacing_mm, depth, shown)
        return height, film_height, dark, g.math('MULTIPLY', f'{label} push · weight', (-3600, y - 350), push, g.math('MULTIPLY', 'wrinkled · strength', (-3700, y - 350), wrinkled, CROSS_STRENGTH))

    main_mm = WRINKLE_SCALE_MM / FOLD_OCTAVE
    cross_mm = main_mm / CROSS_OCTAVE
    folds = across_set('Folds', -2000, WRINKLE_SCALE_MM, WRINKLE_RELIEF_MM[0], FOLD_STRENGTH, 31.0)
    mains = across_set('Main wrinkles', -3000, main_mm, WRINKLE_RELIEF_MM[1], MAIN_STRENGTH, 57.0)
    side = smooth(g, 'Lean side, by region', (-4550, -4000), region, 0.35, 0.65)
    crosses = [lerp(g, f'Cross wrinkles {name}', (-3000, -4000 - 80 * i), a, b, side)
               for i, (name, a, b) in enumerate(zip(('height', 'trough height', 'darkness', 'push'), leaning_set('Cross, leaning left', -4000, cross_mm, CROSS_LEAN, 71.0), leaning_set('Cross, leaning right', -5000, cross_mm, -CROSS_LEAN, 83.0)))]

    def total(label, at, terms):
        """The sum of node outputs."""
        out = terms[0]
        for i, term in enumerate(terms[1:]):
            out = g.math('ADD', f'{label} ({i + 2})', (at[0] + 60 * i, at[1]), out, term)
        return out
    film_heights = [g.math('MULTIPLY', f'{label} trough, the film’s share', (-2850, -2000 - 300 * i), height, 1 - FILM_THICKNESS * fill)
                    for i, (label, height, fill) in enumerate(zip(('Folds', 'Main', 'Cross'), (folds[1], mains[1], crosses[1]), WRINKLE_FILL))]
    push_along = g.math('MULTIPLY', 'Push along (mm)', (-2600, -2400), total('folds + main', (-2800, -2400), [folds[3], mains[3]]), FIBRE_DISTORTION)
    # The leaning sets push across their lines, which run near the fibres: round the section.
    push_round = g.math('MULTIPLY', 'Push round (mm)', (-2600, -2500), total('kinks + cross', (-2800, -2500), [folds[4], mains[4], crosses[3]]), FIBRE_DISTORTION)
    dark = total('Crease darkness', (-2700, -2700), [folds[2], mains[2], crosses[2]])
    dark.node.use_clamp = True
    return {
        'turns': g.math('MULTIPLY_ADD', 'Turns, pushed', (-2400, -2500), push_round, 1 / BELLY_ROUND_MM, turns),
        'along': g.math('ADD', 'Along, pushed', (-2400, -2400), along, push_along),
        'height': total('Wrinkle relief (mm)', (-2700, -2200), [folds[0], mains[0], crosses[0]]),
        'film_height': total('Wrinkle relief under the film (mm)', (-2700, -2300), film_heights),
        'dark': dark, 'position': position, 'wave': wave, 'belly_share': belly_share, 'region': region, 'wrinkled': wrinkled,
    }


def muscle_surface_group():
    """muscleFragment.wesl in nodes, for the belly's slot and the tendon's alike (the junction is blended,
    not cut): crimson fascicles in paler perimysium under a patchy fascia veil, grooves and fibre bundles in
    runs bent by the sheath's wrinkles, single fibres, crinkles and glints from the fine map, a dull tissue lobe
    under a sharp wet coat everywhere, pale fibrous tendon past the junction,
    then the sclera where the insertion melts; light random-walks under it. Feature sizes are the shader's,
    in mm and turns round the section; the browser's detail fade is left out (Cycles filters by sampling)."""
    tree = bpy.data.node_groups.new('Extraocular muscle surface', 'ShaderNodeTree')
    tree.interface.new_socket('Shader', in_out='OUTPUT', socket_type='NodeSocketShader')
    g = Graph(tree)
    g.section('Fibre frame: turns round the section = UV v; mm along and from the junction, melt (attributes)')
    uv = g.add('ShaderNodeUVMap', 'UVMap', (-3000, 400), uv_map='UVMap')
    uvs = g.add('ShaderNodeSeparateXYZ', 'u, turns', (-2800, 400))
    g.feed(uvs.inputs[0], uv.outputs['UV'])
    turns = uvs.outputs['Y']
    frame = g.add('ShaderNodeSeparateXYZ', 'along, from junction, to the far end', (-2800, 150))
    g.feed(frame.inputs[0], g.add('ShaderNodeAttribute', 'fibre_mm', (-3000, 150), attribute_name='fibre_mm').outputs['Vector'])
    along, junction, far_end = frame.outputs['X'], frame.outputs['Y'], frame.outputs['Z']
    melt = g.add('ShaderNodeAttribute', 'melt', (-3000, -100), attribute_name='melt').outputs['Fac']
    tendon = smooth(g, 'Tendon share, ±2.5 mm round the junction', (-2600, 0), junction, JUNCTION_BLEND_MM, -JUNCTION_BLEND_MM)
    wrinkles = sheath_wrinkles(g, turns, along, tendon)
    turns, along = wrinkles['turns'], wrinkles['along']  # the fibres and the map are read where the wrinkles pushed them

    g.section('Fascicles: woven, widths jittered, a shade each drifting along; bundles, tendon fibres, patches')

    def strand_run(label, at, strand, run_mm):
        """How far a line shows along it: runs in staggered cells of run_mm, each a random share of its cell."""
        x, y = at
        cell_at = g.math('MULTIPLY_ADD', f'{label}: cell at', (x - 600, y), along, 1 / run_mm, white_noise(g, f'{label}: stagger', (x - 750, y), strand, 4.0))
        cell = g.math('FLOOR', f'{label}: cell', (x - 450, y), cell_at)
        share = lerp(g, f'{label}: share', (x - 300, y + 80), RUN_SHARE_MIN, 1.0, white_noise(g, f'{label}: share hash', (x - 450, y + 80), strand, g.math('MULTIPLY_ADD', '3 cell + 5', (x - 600, y + 80), cell, 3.0, 5.0)))
        start = g.math('MULTIPLY', f'{label}: start', (x - 300, y - 80), g.math('SUBTRACT', '1 − share', (x - 450, y - 160), 1.0, share), white_noise(g, f'{label}: start hash', (x - 450, y - 80), strand, g.math('MULTIPLY_ADD', '3 cell + 6', (x - 600, y - 80), cell, 3.0, 6.0)))
        run = g.math('DIVIDE', f'{label}: through the run', (x - 150, y), g.math('SUBTRACT', '− start', (x - 250, y), g.math('SUBTRACT', 'in the cell', (x - 350, y), cell_at, cell), start), share)
        run.node.use_clamp = True
        return smooth(g, label, at, g.math('SINE', 'sin π run', (x - 50, y), g.math('MULTIPLY', 'π run', (x - 100, y - 60), run, math.pi)), 0.0, 0.7)

    weave_phase = g.math('MULTIPLY_ADD', 'along / 11 + 2 turns', (-2400, 700), turns, WEAVE_ROUND, g.math('DIVIDE', 'along / 11', (-2600, 700), along, WEAVE_MM))
    weave = g.math('MULTIPLY', 'Weave', (-2050, 700), g.math('SINE', 'sin', (-2200, 700), g.math('MULTIPLY', '2π ·', (-2300, 640), weave_phase, 2 * math.pi)), WEAVE_FASCICLES)
    jitter_noise = noise(g, 'Width noise', (-2200, 550), g.math('MULTIPLY', 'turns · 12', (-2400, 550), turns, JITTER_ROUND), g.math('DIVIDE', 'along / 6 ', (-2400, 480), along, FASCICLE_SHADE_MM), JITTER_ROUND)
    jitter = g.math('MULTIPLY_ADD', 'Jitter', (-2050, 550), jitter_noise, WIDTH_JITTER, -0.5 * WIDTH_JITTER)
    fascicle_at = g.math('MULTIPLY_ADD', 'Fascicle at', (-1850, 600), turns, FASCICLES_ROUND, g.math('ADD', 'weave + jitter', (-1900, 520), weave, jitter))
    fascicle = g.math('FLOOR', 'Fascicle', (-1650, 650), fascicle_at)
    fascicle_id = g.math('FLOORED_MODULO', 'Fascicle id (wraps round the section)', (-1650, 1000), fascicle, FASCICLES_ROUND)
    lean = white_noise(g, 'Lean', (-1450, 1000), fascicle_id, 1.0)
    lean_power = g.math('POWER', '2^(skew (2 lean − 1))', (-1450, 1100), 2.0, g.math('MULTIPLY_ADD', 'skew (2 lean − 1)', (-1600, 1100), lean, 2 * RIDGE_SKEW, -RIDGE_SKEW))
    across = g.math('POWER', 'Across, leaning', (-1500, 550), g.math('MAXIMUM', 'max(·, 1e-4)', (-1650, 480), g.math('FRACT', 'frac', (-1800, 480), fascicle_at), 1e-4), lean_power)
    ridge = g.math('SINE', 'Ridge = sin(π across)', (-1300, 550), g.math('MULTIPLY', 'π across', (-1400, 550), across, math.pi))
    # The groove nearest, switched at the crest: its depth, its run, the two shades meeting over it.
    past = g.math('GREATER_THAN', 'Past the crest', (-1300, 1300), across, 0.5)
    boundary = g.math('ADD', 'Groove nearest', (-1150, 1300), fascicle, past)
    depth = lerp(g, 'Groove depth', (-1300, 1000), RIDGE_DEPTH[0], RIDGE_DEPTH[1], noise(g, 'Depth noise', (-1450, 900), g.math('MULTIPLY_ADD', 'groove · 13 + 7', (-1600, 900), boundary, 13.0, 7.0), g.math('DIVIDE', 'along / 6  ', (-1600, 970), along, FASCICLE_SHADE_MM), FASCICLES_ROUND * 13.0))
    groove_run = strand_run('Groove run', (-850, 1600), g.math('FLOORED_MODULO', 'Groove id (wraps)', (-1650, 1600), boundary, FASCICLES_ROUND), FASCICLE_RUN_MM)
    shade_meet = lerp(g, 'Shades meet over', (-700, 1600), SHADE_MEET[1], SHADE_MEET[0], groove_run)
    along_shade = g.math('DIVIDE', 'along / 6', (-1600, 820), along, FASCICLE_SHADE_MM)
    shade = lerp(g, 'Shade', (-1150, 750),
                 noise(g, 'Shade before the groove', (-1450, 750), g.math('MULTIPLY_ADD', '(groove − 1) · 13', (-1600, 750), boundary, 13.0, -13.0), along_shade, FASCICLES_ROUND * 13.0),
                 noise(g, 'Shade after the groove', (-1450, 650), g.math('MULTIPLY', 'groove · 13', (-1600, 650), boundary, 13.0), along_shade, FASCICLES_ROUND * 13.0),
                 smooth(g, 'Across the groove', (-1300, 600), g.math('SUBTRACT', 'across − past', (-1450, 580), across, past), g.math('MULTIPLY', '− meet', (-1450, 520), shade_meet, -1.0), shade_meet))
    stria_count = g.math('MULTIPLY_ADD', 'Striae count share', (-1300, 1150), white_noise(g, 'Count hash', (-1450, 1200), fascicle_id, 2.0), 2 * STRIA_COUNT_SPREAD, 1 - STRIA_COUNT_SPREAD)

    def stria_phase(label, y, count, cells, cell_mm, wobble):
        """Striae counted across each fascicle (pitch follows its width), leaning with it and wandering."""
        wander = noise(g, f'{label} wander', (-2200, y), g.math('MULTIPLY', f'turns · {cells:g}', (-2400, y), turns, cells), g.math('DIVIDE', f'along / {cell_mm:g}', (-2400, y - 70), along, cell_mm), cells)
        striae = g.math('MULTIPLY', f'across · count · {count / FASCICLES_ROUND:g}', (-1150, y - 70), g.math('MULTIPLY', 'across · count', (-1200, y - 140), across, stria_count), count / FASCICLES_ROUND)
        return g.math('MULTIPLY_ADD', f'{label} phase', (-1050, y), wander, wobble, g.math('ADD', '+ lean', (-1100, y - 70), striae, lean))
    patchy = g.math('MULTIPLY', 'Patches · fascicle strength', (-1650, -100), noise(g, 'Patches', (-1850, -100), g.math('MULTIPLY', 'turns · 12 ', (-2050, -100), turns, JITTER_ROUND), g.math('MULTIPLY_ADD', 'along / 6 + 4', (-2050, -170), along, 1 / FASCICLE_SHADE_MM, 4.0), JITTER_ROUND),
                    lerp(g, 'Fascicle strength', (-1850, -250), BUNDLE_STRENGTH_MIN, 1.0, white_noise(g, 'Strength hash', (-2050, -250), fascicle_id, 3.0)))
    # Tendon bundles run unbroken, a sine taken to zero at the fascicle's edges by the ridge.
    fibre_phase = stria_phase('Tendon fibres', 100, TENDON_FIBRES_ROUND, 30.0, 1.5, 0.6)
    fibres = g.math('MULTIPLY', 'Tendon fibres', (-850, 100), ridge, g.math('SINE', 'sin', (-950, 100), g.math('MULTIPLY', '2π ·', (-1000, 30), fibre_phase, 2 * math.pi)))
    # Belly bundles: a rounded crest per cycle, creased between; each crease (keyed by fascicle and crease)
    # sinks in runs of its own, so two bundles merge where it has surfaced; each bundle's shade drifts along it.
    bundle_phase = stria_phase('Bundles', 300, BUNDLES_ROUND, 40.0, 2.0, 0.8)
    bundle_across = g.math('FRACT', 'Across the bundle', (-950, 300), bundle_phase)
    bundle_crest = g.math('SINE', 'Bundle crest = sin(π across)', (-800, 300), g.math('MULTIPLY', 'π across ', (-850, 360), bundle_across, math.pi))
    bundle_past = g.math('GREATER_THAN', 'Past the bundle crest', (-800, 380), bundle_across, 0.5)
    crease = g.math('ADD', 'Crease nearest', (-650, 380), g.math('MULTIPLY_ADD', '1000 + 64 fascicle', (-800, 450), fascicle_id, 64.0, 1000.0), g.math('ADD', 'cycle + past', (-700, 420), g.math('FLOOR', 'Bundle cycle', (-850, 420), bundle_phase), bundle_past))
    crease_run = strand_run('Crease run', (-450, 450), crease, STRIA_RUN_MM)
    crease_sink = g.math('MULTIPLY', 'Crease sink', (-300, 400), g.math('MULTIPLY', 'depth · run', (-400, 400), lerp(g, 'Crease depth', (-500, 350), BUNDLE_DEPTH[0], BUNDLE_DEPTH[1], white_noise(g, 'Crease depth hash', (-650, 330), crease, 7.0)), crease_run),
                         g.math('MULTIPLY', 'ridge · patches', (-450, 300), ridge, patchy))
    bundles = g.math('MULTIPLY', 'Bundles = (crest − 1) sink', (-200, 350), g.math('SUBTRACT', 'crest − 1', (-350, 330), bundle_crest, 1.0), crease_sink)
    bundle_meet = lerp(g, 'Bundle shades meet over', (-300, 550), SHADE_MEET[1], SHADE_MEET[0], crease_run)
    along_bundle_shade = g.math('DIVIDE', 'along / bundle shade', (-650, 600), along, BUNDLE_SHADE_MM)
    bundle_shade = lerp(g, 'Bundle shade', (-150, 600),
                        noise(g, 'Bundle shade before the crease', (-450, 650), g.math('MULTIPLY_ADD', '(crease − 1) · 13', (-600, 650), crease, 13.0, -13.0), along_bundle_shade, NO_PERIOD),
                        noise(g, 'Bundle shade after the crease', (-450, 550), g.math('MULTIPLY', 'crease · 13', (-600, 550), crease, 13.0), along_bundle_shade, NO_PERIOD),
                        smooth(g, 'Across the crease', (-300, 650), g.math('SUBTRACT', 'across − past ', (-450, 720), bundle_across, bundle_past), g.math('MULTIPLY', '− meet ', (-450, 760), bundle_meet, -1.0), bundle_meet))

    g.section('Relief (mm) and albedo, belly to tendon')
    groove_depth = g.math('MULTIPLY', 'depth · run', (-1550, 400), depth, groove_run)
    groove_height = g.math('MULTIPLY', 'Groove relief', (-1400, 400), g.math('MULTIPLY', '(ridge − 1) depth run', (-1550, 450), g.math('SUBTRACT', 'ridge − 1', (-1700, 450), ridge, 1.0), groove_depth), FASCICLE_RELIEF_MM)
    belly_height = g.math('MULTIPLY_ADD', 'Belly relief', (-1200, 300), bundles, BUNDLE_RELIEF_MM, groove_height)
    tendon_height = g.math('MULTIPLY_ADD', 'Tendon relief', (-1200, 100), g.math('MULTIPLY', 'fibres · patches', (-1600, 100), fibres, patchy), TENDON_RELIEF_MM, g.math('MULTIPLY', 'groove relief · 0.3', (-1400, 50), groove_height, 0.3))
    height = lerp(g, 'Relief (mm)', (-1000, 200), belly_height, tendon_height, tendon)
    groove = g.math('MULTIPLY', 'Groove = (1 − ridge)² depth run', (-1100, 700), g.math('POWER', '(1 − ridge)²', (-1200, 700), g.math('SUBTRACT', '1 − ridge', (-1350, 700), 1.0, ridge), 2.0), groove_depth)
    belly_gain = g.math('MULTIPLY_ADD', '1 + spread (2 shade − 1) + bundle spread (2 bundle shade − 1)', (-1200, 900), shade, 2 * FASCICLE_SHADE_SPREAD,
                        g.math('MULTIPLY_ADD', '1 − spreads + 2 bundle spread · bundle shade', (-1350, 900), bundle_shade, 2 * BUNDLE_SHADE_SPREAD, 1 - FASCICLE_SHADE_SPREAD - BUNDLE_SHADE_SPREAD))
    belly = lerp(g, 'Belly albedo', (-850, 850), vector(g, 'SCALE', 'Belly · gain', (-1050, 900), BELLY_ALBEDO, scale=belly_gain), PERIMYSIUM_ALBEDO, g.math('MULTIPLY', '0.25 groove', (-1050, 750), groove, 0.25))
    tendon_gain = g.math('MULTIPLY_ADD', '1 − 0.05 (0.5 + 0.5 fibres) − 0.04 shade', (-1200, 500), fibres, -0.025, g.math('MULTIPLY_ADD', '0.975 − 0.04 shade', (-1350, 500), shade, -0.04, 0.975))
    position, wave, belly_share, wrinkled = (wrinkles[key] for key in ('position', 'wave', 'belly_share', 'wrinkled'))
    veil_depth = lerp(g, 'Veil depth, by the fascicle shade', (-950, 1250), VEIL_DEPTH[0], VEIL_DEPTH[1], shade)
    veil = g.math('SUBTRACT', 'Veil = 1 − exp(−depth)', (-650, 1300), 1.0, g.math('EXPONENT', 'exp', (-750, 1300), g.math('MULTIPLY', '−depth', (-850, 1250), veil_depth, -1.0)))
    veiled = lerp(g, 'Belly under its veil', (-650, 950), belly, VEIL_ALBEDO, veil)
    albedo = lerp(g, 'Albedo', (-650, 700), veiled, vector(g, 'SCALE', 'Tendon · gain', (-1050, 550), TENDON_ALBEDO, scale=tendon_gain), tendon)
    lobe, f0, _, anisotropy = (lerp(g, label, (-850, 300 - 70 * i), b, t, tendon) for i, (label, b, t) in enumerate(zip(('Lobe (rad)', 'F0', 'Film', 'Anisotropy'), BELLY_SURFACE, TENDON_SURFACE)))
    f0 = g.math('MULTIPLY', 'F0 · tissue gloss', (-800, 160), f0, TISSUE_GLOSS)
    height = g.math('MULTIPLY_ADD', 'Relief + sheath wave', (-950, 200), wave.outputs[0], SHEATH_WAVE_RELIEF_MM, height)
    # The tissue takes the whole relief, the film (the coat) its share of the coarse relief; GGX masking dims the
    # rim on its own (the browser's schlickTo). The browser's veil sees the relief unblurred; Cycles' walk blurs it.
    film_height = g.math('MULTIPLY_ADD', 'Relief under the film', (-850, 120), height, FILM_RELIEF_SHARE, wrinkles['film_height'])
    height = g.math('ADD', 'Relief + wrinkles', (-850, 200), height, wrinkles['height'])
    ior = g.math('DIVIDE', 'IOR = (1 + √F0) / (1 − √F0)', (-500, 230), g.math('ADD', '1 + √F0', (-650, 260), g.math('SQRT', '√F0', (-750, 230), f0), 1.0), g.math('SUBTRACT', '1 − √F0', (-650, 190), 1.0, g.math('SQRT', '√F0 ', (-750, 160), f0)))
    along_fibres = g.add('ShaderNodeTangent', 'Along the fibres (u)', (-650, -50), direction_type='UV_MAP', uv_map='UVMap')
    occlusion_share = lerp(g, 'Occlusion share, 0.3 in tendon', (-950, 430), GROOVE_OCCLUSION / RIDGE_DEPTH[1], 0.3 * GROOVE_OCCLUSION / RIDGE_DEPTH[1], tendon)
    cavity_depth = g.math('MULTIPLY', '(1 − ridge) depth run', (-950, 500), g.math('SUBTRACT', '1 − ridge ', (-1100, 520), 1.0, ridge), groove_depth)
    groove_cavity = g.math('SUBTRACT', 'Groove cavity = 1 − occlusion', (-650, 500), 1.0, g.math('MULTIPLY', 'Groove occlusion', (-800, 500), cavity_depth, occlusion_share))

    g.section('Fine map: single fibres, crinkles, glints (buildMuscleDetail.py), stretched along the fibres, drifting')
    detail_round = max(round(BELLY_ROUND_MM / DETAIL_TILE_MM), 1)
    detail_uv = g.add('ShaderNodeCombineXYZ', 'Detail uv', (-1600, -800))
    g.feed(detail_uv.inputs['X'], g.math('MULTIPLY_ADD', f'turns · {detail_round} + shift', (-1750, -780), turns, float(detail_round), g.math('MULTIPLY_ADD', 'shift (wave − ½)', (-1900, -780), wave.outputs[0], DETAIL_SHIFT, -0.5 * DETAIL_SHIFT)))
    g.feed(detail_uv.inputs['Y'], g.math('MULTIPLY_ADD', 'along / tile length + shift', (-1750, -850), along, 1 / (DETAIL_TILE_MM * DETAIL_STRETCH), g.math('MULTIPLY_ADD', 'shift (region − ½)', (-1900, -850), wrinkles['region'], DETAIL_SHIFT, -0.5 * DETAIL_SHIFT)))
    detail_map = image(MUSCLE_DETAIL_MAP)
    detail_map.colorspace_settings.name = 'Non-Color'
    detail_map.alpha_mode = 'CHANNEL_PACKED'  # alpha is the glint mask, not coverage
    detail = g.add('ShaderNodeTexImage', MUSCLE_DETAIL_MAP.name, (-1400, -800), image=detail_map, extension='REPEAT')
    g.feed(detail.inputs['Vector'], detail_uv.outputs[0])
    texel = g.add('ShaderNodeSeparateColor', 'R G B', (-1200, -800))
    g.feed(texel.inputs[0], detail.outputs['Color'])

    def slope(label, at, channel, tilt):
        """A slope channel (128 = flat) times its tilt."""
        decoded = g.math('MULTIPLY_ADD', f'{label}: (255 c − 128) / 127', (at[0] - 150, at[1]), channel, 255 / 127, -128 / 127)
        return g.math('MULTIPLY', label, at, decoded, tilt)

    wrinkle_cavity = g.math('SUBTRACT', 'Wrinkle cavity', (-950, -1250), 1.0, g.math('MULTIPLY', 'crease dark · darkness', (-1000, -1200), wrinkles['dark'], CREASE_OCCLUSION))
    across_slope = slope('Fibre slope (across)', (-850, -750), texel.outputs[0], g.math('MULTIPLY', 'fibre tilt · belly', (-1000, -810), belly_share, FIBRE_TILT * FIBRE_STRENGTH))
    along_slope = slope('Crinkle slope (along)', (-850, -900), texel.outputs[1], g.math('MULTIPLY', 'crinkle tilt · wrinkled', (-1000, -960), wrinkled, CRINKLE_TILT * CRINKLE_STRENGTH))
    # Tangent space: x along the fibres (uv u), y across (uv v); the surface tilts against each slope.
    tilted = g.add('ShaderNodeCombineXYZ', '(−along, −across, 1)', (-650, -800))
    g.feed(tilted.inputs['X'], g.math('MULTIPLY', '− along', (-700, -900), along_slope, -1.0))
    g.feed(tilted.inputs['Y'], g.math('MULTIPLY', '− across', (-700, -750), across_slope, -1.0))
    tilted.inputs['Z'].default_value = 1.0
    fine_colour = vector(g, 'MULTIPLY_ADD', 'Normal as colour', (-350, -800), vector(g, 'NORMALIZE', 'normalize', (-500, -800), tilted.outputs[0]), 0.5, 0.5)
    fine_normal = g.add('ShaderNodeNormalMap', 'Fine normal', (-200, -800), space='TANGENT', uv_map='UVMap')
    g.feed(fine_normal.inputs['Color'], fine_colour)
    fine_cavity = g.math('SUBTRACT', 'Fine crease cavity', (-650, -650), 1.0, g.math('MULTIPLY', 'Fine occlusion', (-800, -650), texel.outputs[2], g.math('MULTIPLY', 'occlusion · belly', (-950, -650), belly_share, CREASE_OCCLUSION * FINE_OCCLUSION)))
    bundle_cavity = g.math('SUBTRACT', 'Bundle cavity', (-650, -550), 1.0, g.math('MULTIPLY', 'Bundle occlusion', (-800, -550),
                           g.math('MULTIPLY', '(1 − crest)² sink', (-950, -550), g.math('POWER', '(1 − crest)²', (-1100, -550), g.math('SUBTRACT', '1 − crest', (-1250, -550), 1.0, bundle_crest), 2.0), crease_sink),
                           g.math('MULTIPLY', 'occlusion share · belly', (-950, -500), belly_share, BUNDLE_OCCLUSION / BUNDLE_DEPTH[1])))
    # Each scale darkens its own creases, so the shares multiply; the film fills the fine ones, so its cavity skips
    # them; the glints narrow the lobe.
    film_cavity = g.math('MULTIPLY', 'Film cavity', (-500, 420), groove_cavity, g.math('MULTIPLY', 'bundle · wrinkle cavity', (-500, -600), bundle_cavity, wrinkle_cavity))
    cavity = g.math('MULTIPLY', 'Cavity', (-500, 500), film_cavity, fine_cavity)
    lobe = g.math('MULTIPLY', 'Lobe, glints narrowed', (-650, 300), lobe, g.math('SUBTRACT', '1 − sharpness · glint', (-800, -450), 1.0,
                  g.math('MULTIPLY', 'sharpness · glint · belly', (-950, -450), detail.outputs['Alpha'], g.math('MULTIPLY', 'sharpness · belly', (-1100, -450), belly_share, GLINT_SHARPNESS))))
    g.frame = None
    film_weight = g.math('MULTIPLY', 'Film = amount · film cavity', (-450, 350), film_cavity, FILM_AMOUNT)
    bsdf = tissue_bsdf(g, 'Muscle', (-250, 400), vector(g, 'SCALE', 'Albedo · cavity', (-450, 650), albedo, scale=cavity), lobe, ior, film_weight, anisotropy, height, along_fibres.outputs[0])
    # The fine tilt is the sheath's own: under the relief's bump, whole for the tissue, less what the film fills.
    g.feed(bsdf.inputs['Normal'].links[0].from_node.inputs['Normal'], fine_normal.outputs['Normal'])
    g.feed(bsdf.inputs['Specular IOR Level'], g.math('MULTIPLY', 'Reflection · cavity', (-450, 500), cavity, 0.5))  # 0.5 = the IOR's own
    film_fine = g.add('ShaderNodeNormalMap', 'Fine normal under the film', (-200, -950), space='TANGENT', uv_map='UVMap')
    g.feed(film_fine.inputs['Color'], fine_colour)
    film_fine.inputs['Strength'].default_value = 1 - FILM_THICKNESS
    film_bump = g.add('ShaderNodeBump', 'Film relief', (-200, -1100))
    film_bump.inputs['Distance'].default_value = 1.0  # height is in mm, 1 unit
    g.feed(film_bump.inputs['Height'], film_height)
    g.feed(film_bump.inputs['Normal'], film_fine.outputs['Normal'])
    g.feed(bsdf.inputs['Coat Normal'], film_bump.outputs['Normal'])
    bsdf.inputs['Coat Roughness'].default_value = math.sqrt(FILM_LOBE_RAD)
    bsdf.inputs['Coat IOR'].default_value = f0_ior(FILM_F0)
    bsdf.inputs['Anisotropic Rotation'].default_value = 0.25  # the lobe stretches across the fibres
    bsdf.subsurface_method = 'RANDOM_WALK'
    # The melted insertion lies in the sclera's own volume: a second random walk there would leave a grey seam.
    g.feed(bsdf.inputs['Subsurface Weight'], g.math('SUBTRACT', 'Subsurface = 1 − melt', (-500, 120), 1.0, melt))
    bsdf.inputs['Subsurface Scale'].default_value = 1.0
    g.feed(bsdf.inputs['Subsurface Radius'], lerp(g, 'Diffusion (mm)', (-500, 50), BELLY_DIFFUSION_MM, SCLERA_DIFFUSION_MM, tendon))

    g.section('Into the sclera: melt plus noise in 1.8 mm blobs, ± half mid-ramp, none at its ends')
    blobs = g.add('ShaderNodeGroup', 'Blob noise', (-550, -350), node_tree=value_noise_group(3))
    g.feed(blobs.inputs[0], vector(g, 'SCALE', 'position / 1.8 mm', (-700, -350), position.outputs['Object'], scale=1 / SHARE_NOISE_MM))
    ramp = g.math('MULTIPLY', '4 melt (1 − melt)', (-550, -150), g.math('MULTIPLY', 'melt (1 − melt)', (-700, -150), melt, g.math('SUBTRACT', '1 − melt', (-850, -150), 1.0, melt)), 4.0)
    shift = g.math('MULTIPLY', 'Shift', (-350, -250), g.math('MULTIPLY_ADD', 'span (noise − 0.5)', (-350, -400), blobs.outputs[0], SHARE_NOISE_SPAN, -0.5 * SHARE_NOISE_SPAN), ramp)
    share = g.math('ADD', 'Sclera share', (-150, -300), melt, shift)
    share.node.use_clamp = True
    sclera = g.add('ShaderNodeGroup', 'Sclera surface', (-150, -500), node_tree=bpy.data.node_groups['Sclera surface'])
    g.frame = None
    blend = g.add('ShaderNodeMixShader', 'Muscle → sclera', (150, 0))
    g.feed(blend.inputs[0], share)
    g.feed(blend.inputs[1], bsdf.outputs[0])
    g.feed(blend.inputs[2], sclera.outputs[0])
    g.feed(g.add('NodeGroupOutput', 'Group Output', (600, 0)).inputs[0], end_fade(g, (400, 0), blend.outputs[0], far_end))
    return tree


def pulley_material(name):
    """pulleyFragment.wesl: dense fibrous tissue, pale and a little glossy; the parts carry no uv, so the
    fibres are streaks of noise in position, all one way."""
    mat, g, surface = material(name)
    g.section('Streaks 0.1 mm across, 1 mm along a fixed axis')
    position = g.add('ShaderNodeTexCoord', 'Eye-frame position', (-1200, 0)).outputs['Object']
    x = g.math('DIVIDE', 'across / 0.1 mm', (-850, 100), vector(g, 'DOT_PRODUCT', 'Across', (-1000, 100), position, STREAK_SIDE), STREAK_ACROSS_MM)
    y = g.math('DIVIDE', 'along / 1 mm', (-850, -50), vector(g, 'DOT_PRODUCT', 'Along', (-1000, -50), position, STREAK_AXIS), STREAK_ALONG_MM)
    streak = noise(g, 'Streak', (-650, 0), x, y, NO_PERIOD)
    albedo = vector(g, 'SCALE', 'Albedo', (-300, 150), PULLEY_ALBEDO, scale=g.math('MULTIPLY_ADD', '1 − 0.1 streak', (-450, 150), streak, -0.1, 1.0))
    height = g.math('MULTIPLY', 'Relief (mm)', (-450, -100), streak, STREAK_RELIEF_MM)
    lobe, f0, film, anisotropy = PULLEY_SURFACE
    bsdf = tissue_bsdf(g, name, (300, 0), albedo, lobe, f0_ior(f0), film, anisotropy, height)
    g.frame = None
    # The annulus rings the nerve's cut end and fades with it; the trochlea lies far before that plane.
    g.feed(surface, end_fade(g, (650, 0), bsdf.outputs[0], nerve_end_mm(g, (450, 300), position)))


def nerve_cut_material():
    """nerveCutFragment.wesl: cream myelinated fascicles in a web of greyer pial septa, Voronoi cells (F2 − F1)
    on the plane across the nerve, whose axis runs from the globe centre to the cut's centroid (createEyeballDraw).
    It lies at the nerve's far end, so it is gone whenever the end fades."""
    _, axis = nerve_end()
    side = np.cross(axis, (0.0, 1.0, 0.0))
    side /= np.linalg.norm(side)
    mat, g, surface = material('optic nerve')
    g.section('Section plane: (side, up) about the globe centre, in fascicle widths')
    position = g.add('ShaderNodeTexCoord', 'Eye-frame position', (-1600, 0)).outputs['Object']
    offset = vector(g, 'SUBTRACT', 'From the globe centre', (-1400, 0), position, EYE_CENTRE_MM)
    plane = g.add('ShaderNodeCombineXYZ', 'Section (mm)', (-1000, 0))
    g.feed(plane.inputs['X'], vector(g, 'DOT_PRODUCT', 'Side', (-1200, 80), offset, tuple(side)))
    g.feed(plane.inputs['Y'], vector(g, 'DOT_PRODUCT', 'Up', (-1200, -80), offset, tuple(np.cross(side, axis))))
    cells = vector(g, 'SCALE', 'In fascicles', (-800, 0), plane.outputs[0], scale=1 / NERVE_FASCICLE_MM)
    nearest = []
    for n, feature in enumerate(('F1', 'F2')):
        voronoi = g.add('ShaderNodeTexVoronoi', f'Voronoi {feature}', (-600, 150 - 300 * n), voronoi_dimensions='2D', feature=feature)
        g.feed(voronoi.inputs['Vector'], cells)
        voronoi.inputs['Scale'].default_value = 1.0  # the cells are already in fascicle widths
        nearest.append(voronoi.outputs['Distance'])
    border = g.math('MULTIPLY', 'Border (mm) = (F2 − F1) · 0.25', (-250, 0), g.math('SUBTRACT', 'F2 − F1', (-400, 0), nearest[1], nearest[0]), NERVE_FASCICLE_MM)
    septum = g.math('LESS_THAN', 'Septum', (-50, 150), border, NERVE_SEPTUM_MM)
    height = g.math('MULTIPLY', 'Relief (mm)', (-50, -100), g.math('MINIMUM', 'min(border / 0.25, 0.5)', (-150, -100), g.math('DIVIDE', 'border / 0.25', (-250, -100), border, NERVE_FASCICLE_MM), 0.5), NERVE_FASCICLE_RELIEF_MM)
    albedo = lerp(g, 'Albedo', (150, 150), NERVE_FASCICLE_ALBEDO, NERVE_SEPTUM_ALBEDO, septum)
    lobe, f0, film, anisotropy = NERVE_CUT_SURFACE
    bsdf = tissue_bsdf(g, 'Nerve fascicles', (500, 0), albedo, lobe, f0_ior(f0), film, anisotropy, height)
    g.frame = None
    g.feed(surface, end_fade(g, (750, 0), bsdf.outputs[0], nerve_end_mm(g, (550, 300), position)))


def iris_back_material(k):
    """irisBackFragment.wesl: the posterior pigment epithelium, near-black and velvety, folded over the
    tissue's rest radius (the dilation's stored rest_radius_mm), so the folds stretch with the pupil as the
    front's photo does. Its index stays the physical one against the aqueous, as the front's."""
    mat, g, surface = material('iris back')
    g.section('Rest frame: mm out of the margin at rest, turns round the axis')
    xyz = object_position(g, (-2600, 300))
    rest = g.add('ShaderNodeAttribute', 'rest_radius_mm', (-2400, 0), attribute_name='rest_radius_mm').outputs['Fac']
    margin = g.math('SUBTRACT', 'From the margin (rest mm)', (-2200, 0), rest, PUPIL_RADIUS_REST_MM)
    turn = g.math('MULTIPLY_ADD', 'Turn', (-2200, 300), g.math('ARCTAN2', 'Angle', (-2350, 300), xyz.outputs['Y'], xyz.outputs['X']), 1 / (2 * math.pi), 0.5)
    g.section('Structural folds (70, wandering, each its own height), contraction folds and furrows near the pupil')
    wander_noise = noise(g, 'Wander noise', (-1800, 400), g.math('MULTIPLY', 'turn · 24', (-2000, 400), turn, WANDER_CELLS), g.math('DIVIDE', 'margin / 1.2', (-2000, 330), margin, WANDER_CELL_MM), WANDER_CELLS)
    wander = g.math('MULTIPLY_ADD', 'Wander', (-1600, 400), wander_noise, 2 * WANDER, -WANDER)
    structural_at = g.math('MULTIPLY_ADD', 'Structural at', (-1400, 400), turn, STRUCTURAL_FOLDS, wander)
    fold = g.math('WRAP', 'Fold (mod 70)', (-1200, 500), g.math('FLOOR', 'Fold', (-1300, 500), structural_at), STRUCTURAL_FOLDS, 0.0)
    fold_height = g.math('MULTIPLY_ADD', 'Fold height', (-850, 500), white_noise(g, 'Fold hash', (-1000, 500), fold, 11.0), 2 * STRUCTURAL_SPREAD, 1 - STRUCTURAL_SPREAD)
    structural = g.math('MULTIPLY', 'Structural', (-500, 400), g.math('MULTIPLY', 'crest · height', (-650, 450), crest(g, 'Structural crest', (-850, 400), structural_at), fold_height), smooth(g, 'From 0.4-1.2 mm out', (-650, 300), margin, *STRUCTURAL_START_MM))
    roll_span = k['join'] - PUPIL_RADIUS_REST_MM  # the margin's roll stays plain: folds start past its join
    contraction = g.math('MULTIPLY', 'Contraction', (-500, 150), crest(g, 'Contraction crest', (-850, 150), g.math('MULTIPLY_ADD', 'turn · 280 + 4 wander', (-1200, 150), wander, 4.0, g.math('MULTIPLY', 'turn · 280', (-1400, 150), turn, CONTRACTION_FOLDS))),
                         g.math('MULTIPLY', 'Off the roll, gone by 0.5-1.2 mm', (-650, 100), smooth(g, 'Past the roll', (-800, 0), margin, roll_span, 2 * roll_span), smooth(g, 'Gone by 0.5-1.2 mm', (-650, 50), margin, CONTRACTION_END_MM[1], CONTRACTION_END_MM[0])))
    ring = g.math('SUBTRACT', 'Furrow', (-850, -150), 1.0, crest(g, 'Ring crest', (-1000, -150), g.math('DIVIDE', 'margin / 0.2', (-1400, -150), margin, FURROW_PITCH_MM)))
    span = g.math('MULTIPLY', 'Furrow span', (-850, -300), smooth(g, 'In', (-1000, -260), margin, *FURROW_SPAN_MM[:2]), smooth(g, 'Out', (-1000, -360), margin, FURROW_SPAN_MM[3], FURROW_SPAN_MM[2]))
    furrow = g.math('MULTIPLY', 'Furrows', (-500, -150), ring, span)
    height = g.math('MULTIPLY_ADD', 'Relief (mm)', (-250, 150), furrow, -FURROW_DEPTH_MM, g.math('MULTIPLY_ADD', 'Folds (mm)', (-300, 300), contraction, CONTRACTION_HEIGHT_MM, g.math('MULTIPLY', 'structural · 0.05', (-350, 400), structural, STRUCTURAL_HEIGHT_MM)))
    lift = g.math('MULTIPLY', 'Crest share', (-100, 450), height, 1 / STRUCTURAL_HEIGHT_MM)
    lift.node.use_clamp = True
    albedo = vector(g, 'SCALE', 'Albedo', (100, 450), PIGMENT_EPITHELIUM_ALBEDO, scale=g.math('MULTIPLY_ADD', '1 + 0.8 crest share', (-50, 550), lift, CREST_LIFT, 1.0))
    bsdf = tissue_bsdf(g, 'Pigment epithelium', (500, 200), albedo, PIGMENT_ROUGHNESS, STROMA_INDEX / AQUEOUS_INDEX, 0.0, 0.0, height)
    g.frame = None
    g.feed(surface, bsdf.outputs[0])


def ciliary_material():
    """ciliaryFragment.wesl's front faces: the processes pale by their height above the floor (uv x, mm),
    knobbly, blotched and toned per process, the valleys dark; behind the pars plicata (uv y, mm behind the
    root) the pars plana with its striae, darkening into the band at the ora. The browser paints a back face
    seen through a cut as the process's section; Blender's half is the bisected surface, with no back to see."""
    retina = bpy.data.objects.get('retina')
    rim = [v.co.z for v in (retina or bpy.data.objects['ciliary body']).data.vertices]
    ora_z = max(rim) if retina else min(rim)  # oraSerrataZMm: the retina's front rim
    mat, g, surface = material('ciliary body')

    def noise3(label, at, vec):
        node = g.add('ShaderNodeGroup', label, at, node_tree=value_noise_group(3))
        g.feed(node.inputs[0], vec)
        return node.outputs[0]

    g.section('Height above the floor and distance behind the root (uv, mm); the process pitch round the axis')
    uv = g.add('ShaderNodeSeparateXYZ', 'height, along', (-2400, 500))
    g.feed(uv.inputs[0], g.add('ShaderNodeUVMap', 'UVMap', (-2600, 500), uv_map='UVMap').outputs[0])
    stand = g.math('DIVIDE', 'Stand = height / head height', (-2200, 550), uv.outputs['X'], CILIARY_HEAD_HEIGHT_MM)
    plicata = smooth(g, 'Plicata: 1 → 0 over 2-2.4 mm', (-2200, 400), uv.outputs['Y'], CILIARY_PLICATA_MM + 0.4, CILIARY_PLICATA_MM)
    crest = g.math('MULTIPLY', 'Crest', (-2000, 500), smooth(g, 'Standing 0.01-0.12', (-2000, 650), stand, 0.01, 0.12), plicata)
    position = g.add('ShaderNodeTexCoord', 'Eye-frame position', (-2600, 100)).outputs['Object']
    xyz = g.add('ShaderNodeSeparateXYZ', 'x y z', (-2400, 100))
    g.feed(xyz.inputs[0], position)
    around = g.math('MULTIPLY', 'Around (pitches)', (-2000, 150), g.math('ARCTAN2', 'Angle', (-2200, 150), xyz.outputs['Y'], xyz.outputs['X']), CILIARY_PROCESS_COUNT / (2 * math.pi))
    radius = vector(g, 'LENGTH', 'Off the axis', (-2200, 0), vector(g, 'MULTIPLY', 'x y 0', (-2400, 0), position, (1, 1, 0)))
    pitch = g.math('MULTIPLY', 'Pitch (mm)', (-2000, 0), radius, 2 * math.pi / CILIARY_PROCESS_COUNT)

    g.section('Lobes (relief, paler tops) and blotches about a process wide (pallor; the striae wander and patch)')
    lobe = noise3('Lobe', (-1700, 500), vector(g, 'SCALE', 'position / lobe cell', (-1900, 500), position, scale=1 / CILIARY_LOBE_CELL_MM))
    blotch = noise3('Blotch', (-1700, 300), vector(g, 'ADD', '+ 31', (-1850, 300), vector(g, 'SCALE', 'position / blotch cell', (-2000, 300), position, scale=1 / CILIARY_BLOTCH_CELL_MM), 31.0))
    knobbly = g.math('MULTIPLY', 'Knobbly', (-1500, 650), smooth(g, 'Standing 0-0.4', (-1700, 650), stand, 0.0, 0.4), plicata)
    height = g.math('MULTIPLY', 'Relief (mm)', (-1300, 600), knobbly, g.math('MULTIPLY', 'lobe² · height', (-1500, 550), g.math('POWER', 'lobe²', (-1500, 450), lobe, 2.0), CILIARY_LOBE_HEIGHT_MM))

    g.section('Striae on the pars plana: one per process, on the valleys, wandering, patchy')
    at_stria = g.math('MULTIPLY_ADD', 'around + wander (blotch − ½)', (-1500, 150), blotch, CILIARY_STRIA_WANDER, g.math('SUBTRACT', 'around − wander / 2', (-1700, 100), around, 0.5 * CILIARY_STRIA_WANDER))
    off_valley = g.math('MULTIPLY', 'Off the valley (mm)', (-1100, 150), g.math('ABSOLUTE', '|fract − ½|', (-1250, 150), g.math('SUBTRACT', 'fract − ½', (-1350, 150), g.math('FRACT', 'fract', (-1450, 50), at_stria), 0.5)), pitch)
    stria = g.math('MULTIPLY', 'Stria', (-900, 150), smooth(g, 'On the valley', (-1000, 250), off_valley, CILIARY_STRIA_WIDTH_MM, 0.0), blotch)

    g.section('Tone per process: a hash per process, blended across the valley between two')
    process = g.math('FLOOR', 'Process', (-1700, -200), around)
    hashes = [white_noise(g, f'Hash {name}', (-1250, -150 - 150 * i), g.math('WRAP', f'{name} mod count', (-1450, -150 - 150 * i), g.math('ADD', f'{name} process', (-1550, -150 - 150 * i), process, float(i)), CILIARY_PROCESS_COUNT, 0.0), 3.0)
              for i, name in enumerate(('this', 'next'))]
    tone = lerp(g, 'Tone', (-1000, -200), hashes[0], hashes[1], smooth(g, 'Across the pitch', (-1250, -450), g.math('SUBTRACT', 'around − process', (-1450, -450), around, process), 0.0, 1.0))

    g.section('Albedo: crests (pallor by tone, blotch, lobe), flanks, valleys; plana and the ora band; valley light')
    pallor = g.math('MULTIPLY', 'Pallor', (-600, 100), g.math('MULTIPLY', 'tone · blotch', (-750, 150),
                                                             g.math('MULTIPLY_ADD', '1 ± tone', (-900, 0), tone, 2 * CILIARY_PROCESS_TONE, 1 - CILIARY_PROCESS_TONE),
                                                             g.math('MULTIPLY_ADD', '1 ± pallor', (-900, -100), blotch, 2 * CILIARY_PALLOR, 1 - CILIARY_PALLOR)),
                    g.math('MULTIPLY_ADD', '1 ± bead', (-900, -200), lobe, CILIARY_BEAD_CONTRAST, 1 - 0.5 * CILIARY_BEAD_CONTRAST))
    side = lerp(g, 'Valley → flank', (-600, 400), CILIARY_VALLEY_ALBEDO, CILIARY_FLANK_ALBEDO, smooth(g, 'Standing 0-0.35', (-800, 450), stand, 0.0, 0.35))
    processes = lerp(g, 'Processes', (-400, 300), side, vector(g, 'SCALE', 'Crest · pallor', (-450, 150), CILIARY_CREST_ALBEDO, scale=pallor), crest)
    from_ora = g.math('SUBTRACT', 'From the ora (mm)', (-1000, -600), xyz.outputs['Z'], ora_z)
    band = lerp(g, 'Ora band → plana', (-600, -500), ORA_ALBEDO, CILIARY_PLANA_ALBEDO, smooth(g, 'Out of the band', (-800, -550), from_ora, 0.0, CILIARY_ORA_BAND_MM))
    striae = g.math('MULTIPLY_ADD', '1 − darkening · stria', (-600, -350), g.math('MULTIPLY', 'stria past 0.3-1 mm', (-750, -350), stria, smooth(g, 'Past 0.3-1 mm', (-900, -400), from_ora, 0.3, 1.0)), -CILIARY_STRIA_DARKENING, 1.0)
    plana = vector(g, 'SCALE', 'Plana', (-400, -400), band, scale=striae)
    light = lerp(g, 'Valley light', (-400, 600), 1.0, lerp(g, 'By standing', (-600, 650), CILIARY_VALLEY_LIGHT, 1.0, smooth(g, 'Standing 0-0.25', (-800, 700), stand, 0.0, 0.25)), plicata)
    albedo = vector(g, 'SCALE', 'Albedo', (-100, 200), lerp(g, 'Plana → processes', (-250, 0), plana, processes, plicata), scale=light)

    g.section('Wet over the processes, matte under the vitreous base at the ora')
    wet = smooth(g, 'Wet past the vitreous base', (-600, -750), from_ora, 0.0, CILIARY_VITREOUS_BASE_MM)
    f0 = g.math('MULTIPLY', 'F0', (-250, -700), g.math('MULTIPLY', 'wet · light', (-400, -700), wet, light), CILIARY_WET_F0)
    ior = g.math('DIVIDE', 'IOR = (1 + √F0) / (1 − √F0)', (-50, -650), g.math('ADD', '1 + √F0', (-150, -600), g.math('SQRT', '√F0', (-250, -600), f0), 1.0), g.math('SUBTRACT', '1 − √F0', (-150, -750), 1.0, g.math('SQRT', '√F0 ', (-250, -800), f0)))
    lobe_rad = lerp(g, 'Lobe (rad)', (-50, -450), CILIARY_ROUGHNESS[0], CILIARY_ROUGHNESS[1], crest)
    g.frame = None
    bsdf = tissue_bsdf(g, 'Ciliary epithelium', (300, 0), albedo, lobe_rad, ior, 0.0, 0.0, height)
    g.feed(surface, bsdf.outputs[0])


def material(name):
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.node_tree.nodes.clear()
    g = Graph(mat.node_tree)
    out = g.add('ShaderNodeOutputMaterial', 'Material Output', (900, 0))
    return mat, g, out.inputs['Surface']


def refracts(mat, g, surface):
    """Eevee settings, which Cycles ignores. Left unlinked, Eevee's Thickness is about the object's
    size: the ray leaves a sphere that big far behind the iris and the cornea renders opaque. 0 makes
    the surface one interface, as each of these is. Eevee refracts once: what lies behind the cornea
    front (its back, the lens) is not seen through it."""
    mat.use_raytrace_refraction = True
    g.frame = None
    g.feed(surface.node.inputs['Thickness'], g.value('Eevee thickness: one interface', (700, -250), 0.0))


def principled(g, label, at, albedo, roughness=0.5, ior=1.5):
    bsdf = g.add('ShaderNodeBsdfPrincipled', label, at)
    bsdf.inputs['Base Color'].default_value = (*albedo, 1)
    bsdf.inputs['Roughness'].default_value, bsdf.inputs['IOR'].default_value = roughness, ior
    return bsdf


def interface(name, ior, label, absorption=None):
    """A clear surface between two media; ior = n(behind the normal) / n(in front of it). An
    `absorption` (1/mm, R G B) tints the medium behind the normal: Cycles absorbs density × (1 − colour)."""
    mat, g, surface = material(name)
    glass = g.add('ShaderNodeBsdfGlass', label, (500, 0))
    glass.inputs['IOR'].default_value, glass.inputs['Roughness'].default_value = ior, 0.0
    g.feed(surface, glass.outputs[0])
    if absorption is not None:
        density = max(absorption)
        pigment = g.add('ShaderNodeVolumeAbsorption', 'Pigment', (500, -200))
        pigment.inputs['Color'].default_value = (*(1 - a / density for a in absorption), 1)
        pigment.inputs['Density'].default_value = density
        g.feed(surface.node.inputs['Volume'], pigment.outputs[0])
    refracts(mat, g, surface)
    return mat


def vector(g, op, label, at, a=None, b=None, c=None, scale=None):
    node = g.add('ShaderNodeVectorMath', label, at, operation=op)
    for socket, value in zip(node.inputs, (a, b, c)):
        g.feed(socket, (value,) * 3 if isinstance(value, (int, float)) else value)
    if scale is not None:  # the socket exists only for SCALE
        g.feed(node.inputs['Scale'], scale)
    return node.outputs['Value' if op in ('DOT_PRODUCT', 'LENGTH') else 'Vector']


def smooth(g, label, at, x, lo, hi):
    """WGSL smoothstep(lo, hi, x); lo > hi falls from 1 to 0."""
    node = g.add('ShaderNodeMapRange', label, at, interpolation_type='SMOOTHSTEP')
    for name, value in (('Value', x), ('From Min', lo), ('From Max', hi)):
        g.feed(node.inputs[name], value)
    return node.outputs[0]


def end_fade(g, at, shader, from_end_mm):
    """clip.wesl endFaded: the kept share eases from 0 at the far end to 1 END_FADE_MM before it. The browser
    discards by a screen dither; Cycles mixes in a transparent surface, which its samples average the same way."""
    if END_FADE_MM <= 0:
        return shader
    x, y = at
    mix = g.add('ShaderNodeMixShader', 'Far end fades out', at)
    g.feed(mix.inputs[0], smooth(g, 'Kept share, by mm to the far end', (x - 200, y + 150), from_end_mm, 0.0, END_FADE_MM))
    g.feed(mix.inputs[1], g.add('ShaderNodeBsdfTransparent', 'Gone', (x - 200, y - 100)).outputs[0])
    g.feed(mix.inputs[2], shader)
    return mix.outputs[0]


def nerve_end():
    """createEyeballDraw's nerve end (nerveEndConstants.ts): the cut face's centroid, and the nerve's axis from
    the globe centre to it."""
    shell = bpy.data.objects['outer shell']
    depsgraph = bpy.context.evaluated_depsgraph_get()
    mesh = shell.evaluated_get(depsgraph).to_mesh()
    slot = shell.data.materials.find('optic nerve')
    cut = sorted({v for p in mesh.polygons if p.material_index == slot for v in p.vertices})
    centroid = np.array([mesh.vertices[i].co for i in cut]).mean(axis=0)
    shell.evaluated_get(depsgraph).to_mesh_clear()
    axis = centroid - np.array(EYE_CENTRE_MM)
    return centroid, axis / np.linalg.norm(axis)


def nerve_end_mm(g, at, position):
    """clip.wesl nerveEndMm: mm before the nerve's cut end along the nerve, dot(centroid − p, axis)."""
    centroid, axis = nerve_end()
    return g.math('SUBTRACT', 'mm before the nerve\'s cut end', at, float(centroid @ axis), vector(g, 'DOT_PRODUCT', 'Along the nerve', (at[0] - 200, at[1]), position, tuple(axis)))


def lerp(g, label, at, a, b, t):
    """WGSL mix(a, b, t) of floats or, when a or b is a tuple or vector socket, of colours."""
    colour = isinstance(a, tuple) or isinstance(b, tuple) or getattr(a, 'type', '') in ('VECTOR', 'RGBA')
    numbers = not isinstance(a, bpy.types.NodeSocket) and not isinstance(b, bpy.types.NodeSocket)
    if colour:
        span = tuple(y - x for x, y in zip(a, b)) if numbers else vector(g, 'SUBTRACT', f'{label}: b − a', (at[0] - 180, at[1] - 80), b, a)
        return vector(g, 'MULTIPLY_ADD', label, at, span, t, a)
    span = b - a if numbers else g.math('SUBTRACT', f'{label}: b − a', (at[0] - 180, at[1] - 80), b, a)
    return g.math('MULTIPLY_ADD', label, at, t, span, a)


def crest(g, label, at, x):
    """irisBackFragment.wesl crest: one rounded crest per unit of x, creased where two meet."""
    across = g.math('MULTIPLY_ADD', f'{label}: 2 fract − 1', (at[0] - 180, at[1]), g.math('FRACT', f'{label}: fract', (at[0] - 360, at[1]), x), 2.0, -1.0)
    return g.math('SUBTRACT', label, at, 1.0, g.math('POWER', f'{label}: across²', (at[0] - 90, at[1] - 80), across, 2.0))


def value_noise_group(dims):
    """tissue.wesl valueNoise (dims 2: x, y, a Period in x) and valueNoise3 (dims 3: a Vector): smooth value
    noise in [0, 1], one hash per cell corner, blended by smoothstep. Blender's white noise stands in for
    the hash, so cells, contrast and periods are the browser's; only the random values differ."""
    name = f'Value noise {dims}D'
    if name in bpy.data.node_groups:
        return bpy.data.node_groups[name]
    tree = bpy.data.node_groups.new(name, 'ShaderNodeTree')
    for socket in ('X', 'Y', 'Period') if dims == 2 else ('Vector',):
        tree.interface.new_socket(socket, in_out='INPUT', socket_type='NodeSocketVector' if socket == 'Vector' else 'NodeSocketFloat')
    tree.interface.new_socket('Value', in_out='OUTPUT', socket_type='NodeSocketFloat')
    g = Graph(tree)
    group_in = g.add('NodeGroupInput', 'Group Input', (-1400, 0))
    if dims == 2:
        axes = [group_in.outputs['X'], group_in.outputs['Y']]
    else:
        split = g.add('ShaderNodeSeparateXYZ', 'x y z', (-1250, 0))
        g.feed(split.inputs[0], group_in.outputs['Vector'])
        axes = list(split.outputs)
    cells, blends = [], []
    for n, p in enumerate(axes):
        y = 400 - 300 * n
        cell = g.math('FLOOR', f'Cell {"xyz"[n]}', (-1100, y), p)
        local = g.math('SUBTRACT', f'Local {"xyz"[n]}', (-950, y), p, cell)
        rise = g.math('MULTIPLY_ADD', '3 − 2 local', (-800, y - 80), local, -2.0, 3.0)
        cells.append(cell)
        blends.append(g.math('MULTIPLY', f'Blend {"xyz"[n]}', (-650, y), g.math('POWER', 'local²', (-800, y + 60), local, 2.0), rise))
    hashes = {}
    for i, corner in enumerate(np.ndindex(*(2,) * dims)):
        y = 600 - 160 * i
        at = g.add('ShaderNodeCombineXYZ', f'Corner {corner}', (-300, y))
        for n, offset in enumerate(corner):
            coordinate = g.math('ADD', f'+ {offset}', (-480, y - 40 * n), cells[n], float(offset))
            if n == 0 and dims == 2:  # repeats every Period cells, so a coordinate round a section meets itself
                coordinate = g.math('WRAP', 'Wrap to the period', (-400, y), coordinate, group_in.outputs['Period'], 0.0)
            g.feed(at.inputs[n], coordinate)
        hashed = g.add('ShaderNodeTexWhiteNoise', f'Hash {corner}', (-150, y), noise_dimensions=f'{dims}D')
        g.feed(hashed.inputs['Vector'], at.outputs[0])
        hashes[corner] = hashed.outputs['Value']
    for n in range(dims):  # mix along x, then y, then z
        hashes = {c[1:]: lerp(g, f'Mix {"xyz"[n]} {c[1:]}', (100 + 200 * n, 500 - 150 * i), hashes[(0, *c[1:])], hashes[(1, *c[1:])], blends[n])
                  for i, c in enumerate(k for k in hashes if k[0] == 0)}
    out = g.add('NodeGroupOutput', 'Group Output', (800, 0))
    g.feed(out.inputs[0], hashes[()])
    return tree


def noise(g, label, at, x, y, period):
    node = g.add('ShaderNodeGroup', label, at, node_tree=value_noise_group(2))
    for name, value in (('X', x), ('Y', y), ('Period', period)):
        g.feed(node.inputs[name], value)
    return node.outputs[0]


def white_noise(g, label, at, x, y):
    """lib/util hash21Hq of (x, y): Blender's 2D white noise."""
    xy = g.add('ShaderNodeCombineXYZ', f'{label}: (x, y)', (at[0] - 180, at[1]))
    g.feed(xy.inputs['X'], x)
    g.feed(xy.inputs['Y'], y)
    hashed = g.add('ShaderNodeTexWhiteNoise', label, at, noise_dimensions='2D')
    g.feed(hashed.inputs['Vector'], xy.outputs[0])
    return hashed.outputs['Value']


def f0_ior(f0):
    """The IOR whose head-on Fresnel reflectance is f0."""
    return (1 + math.sqrt(f0)) / (1 - math.sqrt(f0))


def tissue_bsdf(g, label, at, albedo, lobe, ior, film, anisotropy, height_mm, tangent=None):
    """tissue.wesl's Tissue as a Principled BSDF: Lambert albedo, a dielectric lobe of `lobe` rad (GGX alpha,
    so roughness is its root), the wet film as a clear coat with the tears' index, the lobe stretched along
    `tangent` by `anisotropy`, and the relief height in mm as bump. Numbers or sockets throughout."""
    bump = g.add('ShaderNodeBump', f'{label} relief', (at[0] - 250, at[1] - 350))
    bump.inputs['Distance'].default_value = 1.0  # height is in mm, 1 unit
    g.feed(bump.inputs['Height'], height_mm)
    bsdf = g.add('ShaderNodeBsdfPrincipled', label, at)
    g.feed(bsdf.inputs['Base Color'], (*albedo, 1.0) if isinstance(albedo, tuple) else albedo)
    g.feed(bsdf.inputs['Normal'], bump.outputs['Normal'])
    roughness = math.sqrt(lobe) if isinstance(lobe, float) else g.math('SQRT', 'Roughness = √lobe', (at[0] - 250, at[1] + 100), lobe)
    for name, value in (('Roughness', roughness), ('IOR', ior), ('Coat Weight', film), ('Anisotropic', anisotropy), ('Tangent', tangent)):
        g.feed(bsdf.inputs[name], value)
    bsdf.inputs['Coat Roughness'].default_value = math.sqrt(FILM_ROUGHNESS)
    bsdf.inputs['Coat IOR'].default_value = TEAR_INDEX
    return bsdf


def fovea_capillaries(g, offset, around, psi, blood):
    """retina.wesl foveaCapillaries: each plexus read where the refracted view meets its depth
    (tissueRay), the superficial vessels as tubes round their wall distance crossed at the slant
    (half wider, half longer) and blurred by the tissue above, the deep sheet's chord and the mean
    along the slanted path; half-oxygenated blood crossed twice, faded at the scan's edge and with
    the camera's distance. A render samples its pixels, so the shader's footprint terms (fade and
    widening) are left out, and Cycles picks no mip, so the deep sheet's added slant blur is too."""
    span_mm, wall_um, radius_range_um, deep_range_um, mean_range_um, edge_mm, near_mm = 2.8, (-20.0, 24.0), 20.0, 8.0, 8.0, (0.45, 1.38), (3.0, 8.0)
    superficial_um, deep_um, depth_ramp_mm, scatter_per_um, refraction, min_slant_cos = (35.0, 85.0), (70.0, 160.0), (0.1, 1.0), 0.06, 1.336 / 1.36, 0.5
    g.section('Tissue ray: the view refracted into the retina (tangential part scaled), the slant capped')
    geometry = g.add('ShaderNodeNewGeometry', 'Geometry (view)', (-2400, 1700))
    incoming = g.add('ShaderNodeVectorTransform', 'Toward the camera, eye frame', (-2200, 1700), vector_type='VECTOR', convert_from='WORLD', convert_to='OBJECT')
    g.feed(incoming.inputs[0], geometry.outputs['Incoming'])
    view = vector(g, 'NORMALIZE', 'View (into the tissue)', (-2000, 1700), vector(g, 'SCALE', '− incoming', (-2100, 1750), incoming.outputs[0], scale=-1.0))
    up = vector(g, 'NORMALIZE', 'Up (toward the centre)', (-2000, 1600), vector(g, 'SCALE', '− offset', (-2100, 1600), offset, scale=-1.0))
    down = g.math('MULTIPLY', 'down = −view · up', (-1800, 1650), vector(g, 'DOT_PRODUCT', 'view · up', (-1900, 1650), view, up), -1.0)
    across = vector(g, 'SCALE', 'Across, refracted', (-1600, 1700), vector(g, 'ADD', 'view + up · down', (-1700, 1700), view, vector(g, 'SCALE', 'up · down', (-1800, 1750), up, scale=down)), scale=refraction)
    slant = g.math('SQRT', 'slant', (-1400, 1650), g.math('MAXIMUM', 'max(·, min²)', (-1500, 1650), g.math('SUBTRACT', '1 − across²', (-1550, 1600), 1.0, vector(g, 'DOT_PRODUCT', 'across²', (-1600, 1600), across, across)), min_slant_cos ** 2))
    run_per_um = g.math('DIVIDE', 'uv per um of depth', (-1200, 1700), g.math('SIGN', 'sign(down)', (-1450, 1750), down), g.math('MULTIPLY', 'slant · 1000 · span', (-1300, 1650), slant, 1000.0 * span_mm))
    run = vector(g, 'SCALE', 'Run per um', (-1100, 1700), vector(g, 'MULTIPLY', 'across x y', (-1200, 1850), across, (1, 1, 0)), scale=run_per_um)

    g.section('Fovea vessels: each sheet read at its depth along the ray, near the pit and the camera')
    detail_map = image(RETINA_DIR / 'fovea_detail.png')
    detail_map.colorspace_settings.name = 'Non-Color'
    off_pit = g.math('MULTIPLY', 'Off the pit (mm)', (-2000, 1300), psi, vector(g, 'LENGTH', '|P − centre|', (-2200, 1300), offset))
    uv = vector(g, 'MULTIPLY_ADD', 'Fovea map uv', (-1800, 1400), around, g.math('DIVIDE', 'off pit / span', (-1800, 1250), off_pit, span_mm), (0.5, 0.5, 0))
    ramp = smooth(g, 'Depth ramp', (-1600, 1900), off_pit, *depth_ramp_mm)
    sheets = []
    for k, (label, depth) in enumerate((('superficial', superficial_um), ('deep', deep_um))):
        y = 1450 + 350 * k
        depth_um = lerp(g, f'{label} depth (um)', (-1400, y + 100), depth[0], depth[1], ramp)
        tex = g.add('ShaderNodeTexImage', f'{detail_map.name} ({label})', (-850, y), image=detail_map, extension='EXTEND')
        g.feed(tex.inputs['Vector'], vector(g, 'MULTIPLY_ADD', f'{label} sheet uv', (-1000, y), run, depth_um, uv))
        rgb = g.add('ShaderNodeSeparateXYZ', 'wall, deep chord, radius', (-650, y))
        g.feed(rgb.inputs[0], tex.outputs['Color'])
        sheets.append((depth_um, tex, rgb))
    (surface_um, tex, rgb), (_, _, deep_rgb) = sheets
    scatter = g.math('MULTIPLY', 'Scatter (um)', (-650, 1250), g.math('SUBTRACT', 'path past head-on', (-800, 1250), g.math('DIVIDE', 'depth / slant', (-950, 1250), surface_um, slant), surface_um), scatter_per_um)
    r = g.math('MULTIPLY', 'radius (um)', (-450, 1500), rgb.outputs['Z'], radius_range_um)
    wall = g.math('MULTIPLY_ADD', 'wall distance (um)', (-450, 1400), rgb.outputs['X'], wall_um[1] - wall_um[0], wall_um[0])
    half = g.math('SQRT', '√slant', (-450, 1300), slant)
    across_um = g.math('MULTIPLY', 'across (um)', (-250, 1400), g.math('MAXIMUM', 'distance (um)', (-300, 1450), g.math('ADD', 'wall + r', (-350, 1400), wall, r), 0.0), half)
    r_sq = g.math('MULTIPLY', 'r²', (-300, 1550), r, r)
    tube_sq = g.math('MAXIMUM', 'tube²', (-150, 1550), g.math('MULTIPLY_ADD', 'r² + scatter²', (-200, 1600), scatter, scatter, r_sq), 1e-6)
    inside = g.math('SUBTRACT', 'tube² − across²', (-50, 1500), tube_sq, g.math('MULTIPLY', 'across²', (-100, 1400), across_um, across_um))
    chord = g.math('MULTIPLY', 'chord (um)', (150, 1500), g.math('MULTIPLY', '2 √', (50, 1500), g.math('SQRT', '√', (0, 1500), g.math('MAXIMUM', 'max(·, 0)', (-25, 1450), inside, 0.0)), 2.0),
                   g.math('DIVIDE', 'r² / (tube² √slant)', (50, 1350), r_sq, g.math('MULTIPLY', 'tube² √slant', (0, 1300), tube_sq, half)))
    deep_minus_mean = g.math('MULTIPLY_ADD', 'deep − mean (um)', (-450, 1800), deep_rgb.outputs['Y'], deep_range_um, g.math('MULTIPLY', '− mean', (-500, 1700), tex.outputs['Alpha'], -mean_range_um))
    to_world = g.add('ShaderNodeVectorTransform', 'One mm, world', (-1350, 1000), vector_type='VECTOR', convert_from='OBJECT', convert_to='WORLD')
    to_world.inputs[0].default_value = (1.0, 0.0, 0.0)
    camera = g.add('ShaderNodeCameraData', 'Camera', (-1350, 850))
    camera_mm = g.math('DIVIDE', 'Camera distance (mm)', (-1150, 900), camera.outputs['View Distance'], vector(g, 'LENGTH', 'World units per mm', (-1150, 1000), to_world.outputs[0]))
    weight = g.math('MULTIPLY', 'weight', (-750, 1000), smooth(g, 'Edge fade', (-950, 1100), off_pit, edge_mm[1], edge_mm[0]), smooth(g, 'Near fade', (-950, 950), camera_mm, near_mm[1], near_mm[0]))
    # Both ways through the net, um to mm, less the local mean the photo already holds.
    above_mean = g.math('ADD', 'chords − mean', (300, 1350), chord, g.math('DIVIDE', 'along the slant', (200, 1700), deep_minus_mean, slant))
    column = g.math('MULTIPLY', 'Column, in and out (mm)', (-550, 1200), above_mean, g.math('MULTIPLY', '2 · weight / 1000', (-600, 1050), weight, 0.002))
    relative = 0.5 * (np.array(blood['oxy']) + np.array(blood['deoxy']))
    return vector(g, 'POWER', 'Capillary transmission', (-250, 1200), (math.e,) * 3, vector(g, 'SCALE', '−25/mm · relative · column', (-400, 1200), tuple(-25.0 * relative), scale=column))


def retina_material():
    """retinaFragment.wesl in nodes (retinaMaterial.py the reference), every number from the bake's
    sidecar: the map placed by position (the mesh's UVs do not follow it), the measured reflectance,
    the relief normal in the bake's tangent frame; a plain matte, as the browser lights it."""
    side = json.loads((RETINA_DIR / 'retina_disc.json').read_text())
    dec, blood = side['material']['decode'], side['material']['constants']
    material_map, relief_map = (image(RETINA_DIR / name) for name in side['material']['files'])
    relief_map.colorspace_settings.name = 'Non-Color'
    mat, g, surface = material('retina')

    g.section('Map: azimuthal equidistant about the ellipsoid centre from the back pole (Blender v runs up)')
    coords = g.add('ShaderNodeTexCoord', 'Eye-frame position', (-2600, 400))
    offset = vector(g, 'SUBTRACT', 'From ellipsoid centre', (-2400, 400), coords.outputs['Object'], side['centreMm'])
    flat = vector(g, 'MULTIPLY', 'dx dy 0', (-2200, 500), offset, (1, 1, 0))
    across = vector(g, 'LENGTH', 'Across', (-2000, 500), flat)
    xyz = g.add('ShaderNodeSeparateXYZ', 'dx dy dz', (-2200, 300))
    g.feed(xyz.inputs[0], offset)
    psi = g.math('ARCTAN2', 'psi', (-1800, 400), across, g.math('MULTIPLY', '−dz', (-2000, 300), xyz.outputs['Z'], -1))
    around = vector(g, 'DIVIDE', 'Around (0 at the pole)', (-1800, 600), flat, across)
    per_psi = g.math('MULTIPLY', 'psi / (2 · edge)', (-1600, 400), psi, 0.5 / math.radians(side['edgePsiDeg']))
    uv = vector(g, 'MULTIPLY_ADD', 'Map uv', (-1400, 500), around, per_psi, (0.5, 0.5, 0))

    g.section('Reflectance = albedoScale · albedo · exp(−a · dMax · mix(DEOXY, OXY, s)); both maps data, alpha straight')
    stored = g.add('ShaderNodeTexImage', material_map.name, (-1150, 600), image=material_map, extension='EXTEND')
    relief = g.add('ShaderNodeTexImage', relief_map.name, (-1150, 250), image=relief_map, extension='EXTEND')
    for tex in (stored, relief):
        g.feed(tex.inputs['Vector'], uv)
    channels = g.add('ShaderNodeSeparateXYZ', 's, slope x, slope y', (-850, 250))
    g.feed(channels.inputs[0], relief.outputs['Color'])
    oxy, deoxy = np.array(blood['oxy']), np.array(blood['deoxy'])
    absorbance = vector(g, 'MULTIPLY_ADD', 'Absorbance', (-650, 450), channels.outputs['X'], tuple(oxy - deoxy), tuple(deoxy))
    depth = g.math('MULTIPLY', '−d = −a · dMax', (-650, 650), stored.outputs['Alpha'], -dec['dMax'])
    transmit = vector(g, 'POWER', 'Vessel transmission', (-450, 550), (math.e,) * 3, vector(g, 'SCALE', '−d · absorbance', (-650, 550), absorbance, scale=depth))
    albedo = vector(g, 'MULTIPLY', 'Albedo', (-450, 750), stored.outputs['Color'], tuple(dec['albedoScale']))
    reflectance = vector(g, 'MULTIPLY', 'Reflectance', (-250, 650), albedo, transmit)
    reflectance = vector(g, 'MULTIPLY', 'With the fovea capillaries', (-50, 650), reflectance, fovea_capillaries(g, offset, around, psi, blood))

    g.section('Relief normal: t along +u, b = N × t, N into the vitreous; facing the viewer from either side')
    unit = 255 / 127 * dec['normalScale']
    slope = g.add('ShaderNodeSeparateXYZ', 'slope', (-650, 150))
    g.feed(slope.inputs[0], vector(g, 'MULTIPLY_ADD', '(byte − 128) / 127 · normalScale', (-850, 100), relief.outputs['Color'], (unit,) * 3, (-128 / 255 * unit,) * 3))
    sx, sy = slope.outputs['Y'], slope.outputs['Z']
    slope_sq = g.math('MULTIPLY_ADD', 'x² + y²', (-450, 150), sx, sx, g.math('MULTIPLY', 'y²', (-450, 0), sy, sy))
    lift = g.math('SQRT', 'z', (-100, 150), g.math('MAXIMUM', 'max(·, 0)', (-250, 150), g.math('SUBTRACT', '1 − x² − y²', (-300, 50), 1.0, slope_sq), 0.0))
    geometry = g.add('ShaderNodeNewGeometry', 'Geometry', (-1400, -200))
    to_object = g.add('ShaderNodeVectorTransform', 'Mesh normal, eye frame', (-1200, -200), vector_type='NORMAL', convert_from='WORLD', convert_to='OBJECT')
    g.feed(to_object.inputs[0], geometry.outputs['Normal'])
    mesh_normal = vector(g, 'NORMALIZE', 'n', (-1000, -200), to_object.outputs[0])
    inward = vector(g, 'FACEFORWARD', 'N (toward the centre)', (-800, -200), mesh_normal, offset, mesh_normal)
    a = g.add('ShaderNodeSeparateXYZ', 'ax ay', (-1400, -450))
    g.feed(a.inputs[0], around)
    rise = g.add('ShaderNodeCombineXYZ', '(0, 0, sin psi)', (-1200, -400))
    g.feed(rise.inputs['Z'], g.math('SINE', 'sin psi', (-1400, -650), psi))
    along_psi = vector(g, 'MULTIPLY_ADD', 'Along psi', (-1000, -400), around, g.math('COSINE', 'cos psi', (-1200, -650), psi), rise.outputs[0])
    along_phi = g.add('ShaderNodeCombineXYZ', 'Along phi (−ay, ax, 0)', (-1000, -600))
    g.feed(along_phi.inputs['X'], g.math('MULTIPLY', '−ay', (-1200, -800), a.outputs['Y'], -1))
    g.feed(along_phi.inputs['Y'], a.outputs['X'])
    squeeze = g.math('DIVIDE', 'sin psi / psi', (-1000, -800), g.math('SINE', 'sin psi ', (-1200, -950), psi), psi)
    along_u = vector(g, 'MULTIPLY_ADD', 'dP/du', (-800, -500), along_phi.outputs[0], g.math('MULTIPLY', '−ay · squeeze', (-800, -800), a.outputs['Y'], g.math('MULTIPLY', '−squeeze', (-900, -950), squeeze, -1)), vector(g, 'SCALE', 'ax · along psi', (-800, -350), along_psi, scale=a.outputs['X']))
    in_plane = g.math('MULTIPLY', '−dot', (-600, -650), vector(g, 'DOT_PRODUCT', 'dP/du · N', (-600, -500), along_u, inward), -1)
    tangent = vector(g, 'NORMALIZE', 't', (-400, -400), vector(g, 'MULTIPLY_ADD', 'dP/du in the tangent plane', (-400, -550), inward, in_plane, along_u))
    bitangent = vector(g, 'CROSS_PRODUCT', 'b = N × t', (-200, -500), inward, tangent)
    shading = vector(g, 'NORMALIZE', 'Shading normal', (300, -300), vector(g, 'MULTIPLY_ADD', 'x t + y b + z N', (100, -300), tangent, sx, vector(g, 'MULTIPLY_ADD', 'y b + z N', (-50, -400), bitangent, sy, vector(g, 'SCALE', 'z N', (-200, -250), inward, scale=lift))))
    incoming = g.add('ShaderNodeVectorTransform', 'Toward the viewer, eye frame', (-200, -750), vector_type='VECTOR', convert_from='WORLD', convert_to='OBJECT')
    g.feed(incoming.inputs[0], geometry.outputs['Incoming'])
    view = vector(g, 'SCALE', 'View ray', (0, -750), incoming.outputs[0], scale=-1.0)
    facing = vector(g, 'FACEFORWARD', 'Facing the viewer', (450, -500), shading, view, inward)
    to_world = g.add('ShaderNodeVectorTransform', 'Normal, world', (650, -500), vector_type='NORMAL', convert_from='OBJECT', convert_to='WORLD')
    g.feed(to_world.inputs[0], facing)

    g.frame = None
    bsdf = g.add('ShaderNodeBsdfDiffuse', 'Matte fundus', (650, 300))
    g.feed(bsdf.inputs['Color'], reflectance)
    g.feed(bsdf.inputs['Normal'], to_world.outputs[0])
    g.feed(surface, bsdf.outputs[0])


def build_materials(sclera_group, k):
    mat, g, surface = material('cornea front')
    g.section('Air to cornea: the tear film reflects (n 1.337), the stroma refracts (n 1.376)')
    fresnel = g.add('ShaderNodeFresnel', 'Tear film Fresnel', (0, 200))
    fresnel.inputs['IOR'].default_value = TEAR_INDEX
    refraction = g.add('ShaderNodeBsdfRefraction', 'Into the cornea', (0, 50))
    refraction.inputs['IOR'].default_value, refraction.inputs['Roughness'].default_value = CORNEA_INDEX, 0.0
    mirror = g.add('ShaderNodeBsdfGlossy', 'Tear film', (0, -100))
    mirror.inputs['Roughness'].default_value = 0.0
    clear = g.add('ShaderNodeMixShader', 'Clear cornea', (250, 100))
    g.feed(clear.inputs[0], fresnel.outputs[0])
    g.feed(clear.inputs[1], refraction.outputs[0])
    g.feed(clear.inputs[2], mirror.outputs[0])
    g.section('Limbus: opaque sclera from 6.0 to 6.75 mm off the axis')
    xyz = object_position(g, (-400, -300))
    radius = g.math('SQRT', 'Radius', (0, -300), g.math('MULTIPLY_ADD', 'x² + y²', (-180, -300), xyz.outputs['X'], xyz.outputs['X'], g.math('POWER', 'y²', (-180, -450), xyz.outputs['Y'], 2)))
    limbus = g.add('ShaderNodeMapRange', 'Limbus', (200, -300), interpolation_type='SMOOTHSTEP')
    g.feed(limbus.inputs['Value'], radius)
    limbus.inputs['From Min'].default_value, limbus.inputs['From Max'].default_value = LIMBUS_INNER_MM, LIMBUS_OUTER_MM
    tissue = g.add('ShaderNodeGroup', 'Sclera surface', (200, -500), node_tree=sclera_group)
    g.frame = None
    blend = g.add('ShaderNodeMixShader', 'Cornea', (600, 0))
    g.feed(blend.inputs[0], limbus.outputs[0])
    g.feed(blend.inputs[1], clear.outputs[0])
    g.feed(blend.inputs[2], tissue.outputs[0])
    g.feed(surface, blend.outputs[0])
    refracts(mat, g, surface)

    # The cornea back's normals face the cornea (+z), the lens's face out into the aqueous.
    interface('cornea back', AQUEOUS_INDEX / CORNEA_INDEX, 'Cornea to aqueous')
    interface('lens', LENS_INDEX / AQUEOUS_INDEX, 'Aqueous to lens cortex', LENS_ABSORPTION_PER_MM)

    mat, g, surface = material('sclera outer')
    tissue = g.add('ShaderNodeGroup', 'Sclera surface', (500, 0), node_tree=sclera_group)
    g.feed(surface, tissue.outputs[0])

    mat, g, surface = material('iris')
    g.section('Polar photo: u = −angle / 2π (clockwise as photographed), v = rest radius, R0 at the top row, root at the bottom')
    xyz = object_position(g, (-1000, 200))
    angle = g.math('ARCTAN2', 'Angle', (-650, 250), xyz.outputs['Y'], xyz.outputs['X'])
    u = g.math('FRACT', 'u', (-300, 250), g.math('MULTIPLY', '−angle / 2π', (-480, 250), angle, -1 / (2 * math.pi)))
    rest = g.add('ShaderNodeAttribute', 'rest_radius_mm', (-650, 0), attribute_name='rest_radius_mm')
    g.section('On the roll (iris.wesl rollAlbedo): the rest radius carried round from the join by arc, folded back at R0; rest frame')
    tube = k['tube']
    across = g.math('SUBTRACT', 'Off the roll centre', (-1150, -450), rest.outputs['Fac'], PUPIL_RADIUS_REST_MM + tube)
    up = g.math('SUBTRACT', 'Above it', (-1150, -550), xyz.outputs['Z'], k['roll_z'])
    turn = g.math('ARCTAN2', 'Turn past the join', (-800, -500),
                  g.math('MULTIPLY_ADD', 'join × section', (-980, -450), up, ROLL_JOIN_COS, g.math('MULTIPLY', '−sin · across', (-1150, -350), across, -ROLL_JOIN_SIN)),
                  g.math('MULTIPLY_ADD', 'join · section', (-980, -550), up, ROLL_JOIN_SIN, g.math('MULTIPLY', 'cos · across', (-1150, -650), across, ROLL_JOIN_COS)))
    behind = g.math('LESS_THAN', 'Round the back', (-650, -600), turn, -0.5 * math.pi)
    arc = g.math('MULTIPLY', 'Arc (mm)', (-500, -500), g.math('MULTIPLY_ADD', 'turn (+2π behind)', (-650, -500), behind, 2 * math.pi, turn), tube)
    carried = g.math('MULTIPLY_ADD', 'join − arc · sin', (-350, -500), arc, -ROLL_JOIN_SIN, k['join'])
    folded = g.math('MAXIMUM', 'Folded at R0', (-200, -450), carried, g.math('SUBTRACT', '2 R0 − r', (-350, -350), 2 * PUPIL_RADIUS_REST_MM, carried))
    on_roll = g.math('LESS_THAN', 'Inward of the join', (-350, -650), rest.outputs['Fac'], k['join'])
    radius = lerp(g, 'Texture radius', (-650, 0), rest.outputs['Fac'], folded, on_roll)
    g.frame = None
    row = g.add('ShaderNodeMapRange', 'v', (-480, 0))
    g.feed(row.inputs['Value'], radius)
    row.inputs['From Min'].default_value, row.inputs['From Max'].default_value = PUPIL_RADIUS_REST_MM, k['root']
    row.inputs['To Min'].default_value, row.inputs['To Max'].default_value = 1.0, 0.0
    uv = g.add('ShaderNodeCombineXYZ', 'Iris uv', (-150, 150))
    g.feed(uv.inputs['X'], u)
    g.feed(uv.inputs['Y'], row.outputs[0])
    g.section('Stroma: photo colour, relief (alpha − 128/255) · 0.34 mm at a share of its slope, matte in aqueous')
    tex = g.add('ShaderNodeTexImage', 'polar_relief.png', (50, 150), image=image(IRIS_MAP), extension='REPEAT')
    g.feed(tex.inputs['Vector'], uv.outputs[0])
    height = g.math('MULTIPLY', 'Relief (mm)', (350, -100), g.math('SUBTRACT', 'Alpha − zero', (350, -250), tex.outputs['Alpha'], IRIS_RELIEF_ZERO / 255), IRIS_RELIEF_RANGE_MM)
    g.frame = None
    bump = g.add('ShaderNodeBump', 'Stroma relief', (450, -250))
    bump.inputs['Distance'].default_value = 1.0  # height is in mm, 1 unit
    bump.inputs['Strength'].default_value = IRIS_RELIEF_SHADING
    g.feed(bump.inputs['Height'], height)
    bsdf = g.add('ShaderNodeBsdfDiffuse', 'Stroma', (700, 150))
    g.feed(bsdf.inputs['Color'], tex.outputs['Color'])
    g.feed(bsdf.inputs['Normal'], bump.outputs['Normal'])
    g.feed(surface, bsdf.outputs[0])

    retina_material()
    iris_back_material(k)
    ciliary_material()


def build_worlds():
    """One world per bench environment, named by its id; strength is the bench's exposure scale."""
    index = json.loads((ENV_DIR / 'environments.json').read_text())
    for entry in index['environments']:
        env_id = entry['id']
        world = bpy.data.worlds.new(env_id)
        world.use_fake_user = True  # unassigned worlds would not be saved
        world.use_nodes = True
        world.node_tree.nodes.clear()
        g = Graph(world.node_tree)
        g.section(f"{entry['label']} ({entry['author']}, Poly Haven, CC0)")
        coords = g.add('ShaderNodeTexCoord', 'Direction', (-900, 0))
        turn = g.add('ShaderNodeMapping', 'Eye frame + env rotation', (-700, 0))
        turn.inputs['Rotation'].default_value = (0, 0, math.radians(ENV_BASE_TURN_DEG))
        g.feed(turn.inputs['Vector'], coords.outputs['Generated'])
        tex = g.add('ShaderNodeTexEnvironment', entry['id'], (-500, 0), image=bpy.data.images.load(str(next((ENV_DIR / 'src' / env_id).glob('*.hdr')))))
        g.feed(tex.inputs['Vector'], turn.outputs[0])
        light = g.add('ShaderNodeBackground', 'Environment', (-200, 0))
        light.inputs['Strength'].default_value = json.loads((ENV_DIR / f'{env_id}.json').read_text())['exposureScale']
        g.feed(light.inputs['Color'], tex.outputs['Color'])
        g.section('Camera rays see the bench backdrop')
        path = g.add('ShaderNodeLightPath', 'Light Path', (-200, 300))
        backdrop = g.add('ShaderNodeBackground', 'Bench backdrop', (-200, -200))
        backdrop.inputs['Color'].default_value = (*BENCH_BACKGROUND, 1)
        g.frame = None
        mix = g.add('ShaderNodeMixShader', 'World', (100, 0))
        g.feed(mix.inputs[0], path.outputs['Is Camera Ray'])
        g.feed(mix.inputs[1], light.outputs[0])
        g.feed(mix.inputs[2], backdrop.outputs[0])
        out = g.add('ShaderNodeOutputWorld', 'World Output', (300, 0))
        g.feed(out.inputs['Surface'], mix.outputs[0])


def build_back_materials():
    """The back of the globe, each part the browser's shader in nodes: the muscles (muscleFragment.wesl), the
    trochlea and annulus of Zinn (pulleyFragment.wesl), the nerve's cut end (nerveCutFragment.wesl) and its
    sheath (nerveSheathFragment.wesl). Only a first build's placeholder sheath is a guess [M]."""
    muscle_fibre_frames()
    muscle = muscle_surface_group()
    for name in ('extraocular muscle', 'extraocular tendon'):
        mat, g, surface = material(name)
        g.feed(surface, g.add('ShaderNodeGroup', 'Extraocular muscle surface', (500, 0), node_tree=muscle).outputs[0])
    for name in ('annulus of Zinn', 'trochlea'):
        pulley_material(name)
    nerve_cut_material()
    tissues = {}  # albedo, subsurface weight, radius R G B (mm), roughness
    if SHEATH_CHART.exists():
        nerve_sheath_material()
    else:  # a first build: the map is grown from this build's -nerve.json
        print(f'no {SHEATH_MAP.name} yet: run growScleraVessels.py, then build again; the sheath is plain till then')
        tissues['optic nerve sheath'] = ((0.85, 0.82, 0.76), 0.4, (0.7, 0.5, 0.4), 0.3)
    for name, (albedo, weight, radius, roughness) in tissues.items():
        mat, g, surface = material(name)
        bsdf = principled(g, name, (500, 0), albedo, roughness, TEAR_INDEX)
        bsdf.subsurface_method = 'RANDOM_WALK'
        bsdf.inputs['Subsurface Weight'].default_value = weight
        bsdf.inputs['Subsurface Radius'].default_value = radius
        g.feed(surface, bsdf.outputs[0])


def build(whole, section, marks, points):
    scene = bpy.context.scene
    rig = bpy.data.objects.new('eye frame (+y up, +z out)', None)
    scene.collection.objects.link(rig)
    rig.matrix_world = EYE_TO_BLENDER
    for obj in list(bpy.data.objects):
        if obj is not rig and obj.parent is None:
            obj.parent = rig
            obj.matrix_parent_inverse = Matrix.Identity(4)

    k = remap_constants(bpy.data.objects['iris'])
    wrap_lip(k)
    group = dilation_group(k, pupil_edge_ring())
    for name in ('iris', 'iris ·half'):
        modifier = bpy.data.objects[name].modifiers.new('Pupil dilation', 'NODES')
        modifier.node_group = group
    check_dilation(bpy.data.objects['iris'], k)
    build_materials(sclera_surface_group(), k)
    build_back_materials()
    build_worlds()

    cam = bpy.data.objects.new('bench camera', bpy.data.cameras.new('bench camera'))
    scene.collection.objects.link(cam)
    cam.parent = rig
    scene.camera = cam

    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 64
    scene.cycles.device = 'GPU'  # the file opens on GPU compute; a headless run enables Metal (apply_bench_link)
    scene.cycles.use_denoising = scene.cycles.use_preview_denoising = True
    scene.cycles.max_bounces = scene.cycles.transmission_bounces = 16
    scene.cycles.glossy_bounces, scene.cycles.diffuse_bounces = 8, 4
    scene.view_settings.view_transform = 'Standard'  # renders are tone-mapped as the bench does (apply_bench_link)
    scene.eevee.use_raytracing = True
    scene.eevee.taa_render_samples = scene.eevee.taa_samples = 128
    whole.hide_render = False
    section.hide_viewport = True  # on the collection itself, so it holds where the .blend is linked
    for coll in (section, marks, points):
        coll.hide_render = True
        bpy.context.view_layer.layer_collection.children[coll.name].hide_viewport = True
