"""Blender: the physical render reference for the whole-eye model, a Cycles ground truth to hold the
browser look against. whole_eye.py calls build() after it has written the GLB, so nothing here can
change the browser's model. Refracting cornea and lens, the iris as a mesh dilated by geometry nodes,
a scattering sclera, the browser's own maps and the bench's HDRIs. Numbers mirrored from the browser
are checked by tests/services/gpu/shaders/eyeBlenderReference.parity.test.ts.
"""
import json
import math
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix

EYE_RAW = Path(__file__).resolve().parents[4] / 'data' / 'raw' / 'eye'
IRIS_MAP = EYE_RAW / 'iris' / 'polar_relief.png'
SCLERA_MAP = EYE_RAW / 'sclera' / 'sclera_disc.png'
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
ROLL_BLEND_TUBES = 0.6
BISECTION_STEPS = 24  # 7 mm / 2^24: well under a nanometre

# Optics (optics.wesl). The tear film reflects; its 3 um layer does not bend the ray, the cornea does.
CORNEA_INDEX = 1.376
AQUEOUS_INDEX = 1.336
TEAR_INDEX = 1.337
LENS_INDEX = 1.386
STROMA_INDEX = 1.40  # [M] against the aqueous it reflects ~0.02 %: the iris has no real specular
LIMBUS_INNER_MM = 6.0
LIMBUS_OUTER_MM = 6.75

# Maps (corneaFragment.wesl, sclera.wesl, light.wesl).
IRIS_RELIEF_RANGE_MM = 0.34
IRIS_RELIEF_ZERO = 128
SCLERA_RELIEF_RANGE_MM = 0.03
EYE_CENTRE_MM = (0.0, 0.0, -12.25)
SCLERA_REDUCED_SCATTERING = (52.1, 63.6, 84.5)  # 1/cm, Bashkatov 2009, R G B
SCLERA_ABSORPTION = (0.35, 0.81, 2.23)
# Christensen-Burley's radius is the diffuse mean free path 1 / sigma_tr, in mm (1 unit).
SCLERA_DIFFUSION_MM = tuple(10 / math.sqrt(3 * a * (a + s)) for a, s in zip(SCLERA_ABSORPTION, SCLERA_REDUCED_SCATTERING))
SCLERA_ROUGHNESS = 0.18  # GGX alpha = 0.03 rad, inside the tear film's 0.018-0.05 rad blur
PIGMENT_EPITHELIUM_ALBEDO = (0.03, 0.018, 0.012)  # the browser's ruff
CILIARY_ALBEDO = (0.03, 0.02, 0.015)  # [M] pigmented, near black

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
    return dict(root=root, collarette=collarette, join=join, blend=ROLL_BLEND_TUBES * tube)


def dilation_group(k):
    """Geometry nodes: tissue at rest radius r0 moves to r with r^2 + w(r) (R0^2 - P^2) = r0^2, the
    browser's irisRestRadius solved forward by bisection; the root stays put."""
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

    g.section('Move radially')
    scale = g.math('DIVIDE', 'r / r0', (1150, -300), mix.outputs['Result'], r0)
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


def sclera_surface_group():
    """The sclera's shading, shared by its own material and the cornea's limbal band."""
    tree = bpy.data.node_groups.new('Sclera surface', 'ShaderNodeTree')
    tree.interface.new_socket('Shader', in_out='OUTPUT', socket_type='NodeSocketShader')
    g = Graph(tree)
    g.section('Disc map: radius = polar angle about the globe centre / 2 pi (sclera.wesl), v flipped')
    coords = g.add('ShaderNodeTexCoord', 'Eye-frame position', (-1300, 100))
    offset = g.add('ShaderNodeVectorMath', 'From globe centre', (-1100, 100), operation='SUBTRACT')
    g.feed(offset.inputs[0], coords.outputs['Object'])
    offset.inputs[1].default_value = EYE_CENTRE_MM
    xyz = g.add('ShaderNodeSeparateXYZ', 'dx dy dz', (-900, 100))
    g.feed(xyz.inputs[0], offset.outputs[0])
    across = g.math('SQRT', 'Across', (-550, 200), g.math('MULTIPLY_ADD', 'dx² + dy²', (-720, 200), xyz.outputs['X'], xyz.outputs['X'], g.math('POWER', 'dy²', (-720, 350), xyz.outputs['Y'], 2)))
    polar = g.math('ARCTAN2', 'Polar angle', (-550, 50), across, xyz.outputs['Z'])
    per_mm = g.math('DIVIDE', 'Angle / (2π · across)', (-380, 100), polar, g.math('MULTIPLY', '2π · across', (-380, 250), across, 2 * math.pi))
    u = g.math('MULTIPLY_ADD', 'u', (-200, 150), per_mm, xyz.outputs['X'], 0.5)
    v = g.math('MULTIPLY_ADD', 'v', (-200, 0), g.math('MULTIPLY', '−dy', (-380, -50), xyz.outputs['Y'], -1), per_mm, 0.5)
    uv = g.add('ShaderNodeCombineXYZ', 'Disc uv', (-50, 100))
    g.feed(uv.inputs['X'], u)
    g.feed(uv.inputs['Y'], v)
    g.section('Albedo, vessel relief (alpha · 0.03 mm), Bashkatov 2009 scattering')
    tex = g.add('ShaderNodeTexImage', 'sclera_disc.png', (150, 100), image=image(SCLERA_MAP), extension='EXTEND')
    g.feed(tex.inputs['Vector'], uv.outputs[0])
    bump = g.add('ShaderNodeBump', 'Vessel relief', (450, -100))
    bump.inputs['Distance'].default_value = 1.0  # height is in mm, 1 unit
    g.feed(bump.inputs['Height'], g.math('MULTIPLY', 'Relief (mm)', (450, 50), tex.outputs['Alpha'], SCLERA_RELIEF_RANGE_MM))
    bsdf = g.add('ShaderNodeBsdfPrincipled', 'Sclera', (700, 100), subsurface_method='BURLEY')
    g.feed(bsdf.inputs['Base Color'], tex.outputs['Color'])
    g.feed(bsdf.inputs['Normal'], bump.outputs[0])
    bsdf.inputs['Subsurface Weight'].default_value = 1.0
    bsdf.inputs['Subsurface Radius'].default_value = SCLERA_DIFFUSION_MM
    bsdf.inputs['Subsurface Scale'].default_value = 1.0
    bsdf.inputs['Roughness'].default_value = SCLERA_ROUGHNESS
    bsdf.inputs['IOR'].default_value = TEAR_INDEX
    out = g.add('NodeGroupOutput', 'Group Output', (1000, 100))
    g.feed(out.inputs[0], bsdf.outputs[0])
    return tree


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


def interface(name, ior, label):
    """A clear surface between two media; ior = n(behind the normal) / n(in front of it)."""
    mat, g, surface = material(name)
    glass = g.add('ShaderNodeBsdfGlass', label, (500, 0))
    glass.inputs['IOR'].default_value, glass.inputs['Roughness'].default_value = ior, 0.0
    g.feed(surface, glass.outputs[0])
    refracts(mat, g, surface)
    return mat


def vector(g, op, label, at, a=None, b=None, c=None, scale=None):
    node = g.add('ShaderNodeVectorMath', label, at, operation=op)
    for socket, value in zip(node.inputs, (a, b, c)):
        g.feed(socket, value)
    if scale is not None:  # the socket exists only for SCALE
        g.feed(node.inputs['Scale'], scale)
    return node.outputs['Value' if op in ('DOT_PRODUCT', 'LENGTH') else 'Vector']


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
    interface('lens', LENS_INDEX / AQUEOUS_INDEX, 'Aqueous to lens cortex')

    mat, g, surface = material('sclera outer')
    tissue = g.add('ShaderNodeGroup', 'Sclera surface', (500, 0), node_tree=sclera_group)
    g.feed(surface, tissue.outputs[0])

    mat, g, surface = material('iris')
    g.section('Polar photo: u = −angle / 2π (clockwise as photographed), v = rest radius, R0 at the top row, root at the bottom')
    xyz = object_position(g, (-1000, 200))
    angle = g.math('ARCTAN2', 'Angle', (-650, 250), xyz.outputs['Y'], xyz.outputs['X'])
    u = g.math('FRACT', 'u', (-300, 250), g.math('MULTIPLY', '−angle / 2π', (-480, 250), angle, -1 / (2 * math.pi)))
    rest = g.add('ShaderNodeAttribute', 'rest_radius_mm', (-650, 0), attribute_name='rest_radius_mm')
    row = g.add('ShaderNodeMapRange', 'v', (-480, 0))
    g.feed(row.inputs['Value'], rest.outputs['Fac'])
    row.inputs['From Min'].default_value, row.inputs['From Max'].default_value = PUPIL_RADIUS_REST_MM, k['root']
    row.inputs['To Min'].default_value, row.inputs['To Max'].default_value = 1.0, 0.0
    uv = g.add('ShaderNodeCombineXYZ', 'Iris uv', (-150, 150))
    g.feed(uv.inputs['X'], u)
    g.feed(uv.inputs['Y'], row.outputs[0])
    g.section('Stroma: photo colour, relief (alpha − 128/255) · 0.34 mm, wet in aqueous')
    tex = g.add('ShaderNodeTexImage', 'polar_relief.png', (50, 150), image=image(IRIS_MAP), extension='REPEAT')
    g.feed(tex.inputs['Vector'], uv.outputs[0])
    height = g.math('MULTIPLY', 'Relief (mm)', (350, -100), g.math('SUBTRACT', 'Alpha − zero', (350, -250), tex.outputs['Alpha'], IRIS_RELIEF_ZERO / 255), IRIS_RELIEF_RANGE_MM)
    bump = g.add('ShaderNodeBump', 'Stroma relief', (520, -100))
    bump.inputs['Distance'].default_value = 1.0
    g.feed(bump.inputs['Height'], height)
    bsdf = principled(g, 'Stroma', (700, 150), (1, 1, 1), 0.6, STROMA_INDEX / AQUEOUS_INDEX)
    g.feed(bsdf.inputs['Base Color'], tex.outputs['Color'])
    g.feed(bsdf.inputs['Normal'], bump.outputs[0])
    g.frame = None
    g.feed(surface, bsdf.outputs[0])

    retina_material()
    for name, albedo in (('iris back', PIGMENT_EPITHELIUM_ALBEDO), ('ciliary body (guess)', CILIARY_ALBEDO)):
        mat, g, surface = material(name)
        g.feed(surface, principled(g, name, (500, 0), albedo, 0.6, STROMA_INDEX / AQUEOUS_INDEX).outputs[0])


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
    """The back of the globe: wet, scattering tissue. Albedos and scattering radii (mm) are plausible
    guesses [M], not measured: nothing here is mirrored by the browser."""
    tissues = {  # albedo, subsurface weight, radius R G B (mm), roughness
        'extraocular muscle': ((0.35, 0.05, 0.04), 0.6, (1.2, 0.35, 0.2), 0.35),
        'extraocular tendon': ((0.82, 0.78, 0.70), 0.4, (0.6, 0.45, 0.35), 0.3),
        'annulus of Zinn': ((0.82, 0.78, 0.70), 0.4, (0.6, 0.45, 0.35), 0.3),
        'trochlea': ((0.82, 0.84, 0.85), 0.5, (0.8, 0.7, 0.6), 0.25),
        'optic nerve sheath': ((0.85, 0.82, 0.76), 0.4, (0.7, 0.5, 0.4), 0.3),
        'optic nerve': ((0.88, 0.85, 0.74), 0.3, (0.5, 0.4, 0.3), 0.4),
    }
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
    group = dilation_group(k)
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
