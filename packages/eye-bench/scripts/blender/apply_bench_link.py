"""Blender: set the reference .blend to an eye-bench link (camera, pupil, environment), optionally
render it and tone-map it as the bench does. Keys: yaw pitch roll dist tx ty tz (the body arm), site
heading elev range (the site arm), pupil env envrot.

Blender --background --factory-startup data/raw/eye/rloct/whole-eye-de98.blend \
  --python packages/eye-bench/scripts/blender/apply_bench_link.py -- '<link or ?query>' \
  [--render <out.png>] [--engine cycles|eevee] [--size 1600x900] [--samples 64] [--save]

--render writes <out>.exr (linear) and <out>.png (the bench's exposure 1 + ACES fit, sRGB).
--save keeps the link in the .blend.
"""
import argparse
import json
import math
import sys
from pathlib import Path
from urllib.parse import parse_qsl

import bpy
import numpy as np
from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import eye_reference  # noqa: E402

# packages/eye-bench/src/data/eyeBench.constants.ts and eyeParams.constant.ts
BENCH_FOV_Y_DEG = 30
BENCH_DIST_MIN_MM = 0.02
BENCH_DIST_MAX_MM = 300
BENCH_PITCH_LIMIT_DEG = 89
BENCH_PAN_LIMIT_MM = 30
# src/camera/data/siteFrames.constant.ts: each site's point (eye frame, mm) and its surface's
# up, north and east as siteEyeFrame derives them (the fovea's up is the body pole: north is +y).
# The fovea's turntable pivots in the ganglion cell's nucleus, 0.55 mm temporal of the pit, a
# fifth of the way in from its top, clear of mitochondria (GANGLION_PIVOT_CELL_UM).
# The ganglion pivot in the eye, mm: the cell pipeline writes it with the pivot (writePlacement.py).
FOVEA_POINT_MM = tuple(json.loads((Path(__file__).resolve().parents[2] / 'src/camera/data/benchPlacement.json')
                             .read_text())['foveaPointMm'])
FOVEA_UP = (0.0, 0.0, 1.0)
FOVEA_NORTH = (0.0, 1.0, 0.0)
FOVEA_EAST = (1.0, 0.0, 0.0)
SITES = dict(fovea=(FOVEA_POINT_MM, FOVEA_UP, FOVEA_NORTH, FOVEA_EAST))
DEFAULTS = dict(yaw=0.0, pitch=0.0, roll=0.0, dist=60.0, tx=0.0, ty=0.0, tz=0.0, site='', heading=180.0, elev=90.0, range=3.0, pupil=eye_reference.PUPIL_RADIUS_REST_MM, env='analytic', envrot=0.0)


def parse_link(link):
    query = link.split('?', 1)[1] if '?' in link else link
    pose = dict(DEFAULTS)
    for key, value in parse_qsl(query.split('#', 1)[0]):
        if key in pose:
            pose[key] = value if key in ('env', 'site') else float(value)
    clamp = lambda x, lo, hi: min(hi, max(lo, x))  # noqa: E731
    pose['dist'] = clamp(pose['dist'], BENCH_DIST_MIN_MM, BENCH_DIST_MAX_MM)
    pose['pitch'] = clamp(pose['pitch'], -BENCH_PITCH_LIMIT_DEG, BENCH_PITCH_LIMIT_DEG)
    for key in ('tx', 'ty', 'tz'):
        pose[key] = clamp(pose[key], -BENCH_PAN_LIMIT_MM, BENCH_PAN_LIMIT_MM)
    return pose


def site_camera(pose):
    """sitePoseToBodyArm.ts: the site turntable's eye at heading, elevation and range from the site,
    looking at it, roll-free about the site's up (canonicalBasisAt)."""
    point, up, north, east = (Vector(v) for v in SITES[pose['site']])
    h, e = math.radians(pose['heading']), math.radians(pose['elev'])
    away = math.cos(h) * north + math.sin(h) * east
    eye = point + pose['range'] * (math.cos(e) * away + math.sin(e) * up)
    return eye, (point - eye).normalized(), math.cos(e) * up - math.sin(e) * away


def camera_in_eye_frame(pose):
    """bodyFixedOfBenchPose.ts: the orbit about the panned eye centre, looking at it, +y up turned by the roll; or
    the site arm's camera when the link names a site."""
    if pose['site']:
        eye, forward, up = site_camera(pose)
        right = forward.cross(up)
    else:
        yaw, pitch = math.radians(pose['yaw']), math.radians(pose['pitch'])
        target = Vector(eye_reference.EYE_CENTRE_MM) + Vector((pose['tx'], pose['ty'], pose['tz']))
        eye = target + pose['dist'] * Vector((math.cos(pitch) * math.sin(yaw), math.sin(pitch), math.cos(pitch) * math.cos(yaw)))
        forward = (target - eye).normalized()
        level = forward.cross(Vector((0, 1, 0))).normalized()
        plumb = level.cross(forward)
        roll = math.radians(pose['roll'])
        right = math.cos(roll) * level + math.sin(roll) * plumb
        up = math.cos(roll) * plumb - math.sin(roll) * level
    # A Blender camera looks down its local -z with +y up.
    return Matrix.Translation(eye) @ Matrix((right, up, -forward)).transposed().to_4x4()


def apply_link(scene, link):
    pose = parse_link(link)
    cam = scene.camera
    cam.matrix_basis = camera_in_eye_frame(pose)  # parented to the eye frame
    cam.data.sensor_fit = 'VERTICAL'
    cam.data.angle_y = math.radians(BENCH_FOV_Y_DEG)
    cam.data.clip_start, cam.data.clip_end = 0.1, 1000.0
    for name in ('iris', 'iris ·half'):
        eye_reference.set_pupil(bpy.data.objects[name], pose['pupil'])
    env = pose['env']
    if env not in bpy.data.worlds:
        print(f"env '{env}': the bench's analytic windows are not modelled here; using {eye_reference.DEFAULT_ENVIRONMENT}")
        env = eye_reference.DEFAULT_ENVIRONMENT
    scene.world = bpy.data.worlds[env]
    turn = scene.world.node_tree.nodes['Eye frame + env rotation']
    turn.inputs['Rotation'].default_value = (0, 0, math.radians(eye_reference.ENV_BASE_TURN_DEG - pose['envrot']))
    print('applied', pose)
    return pose


def aces(x):
    """lib/tonemap.wesl applyAces (Narkowicz's fit), then the sRGB encoding of the canvas view."""
    mapped = np.clip(x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14), 0, 1)
    return np.where(mapped <= 0.0031308, 12.92 * mapped, 1.055 * mapped ** (1 / 2.4) - 0.055)


def render(scene, out_png, engine, size, samples):
    scene.render.resolution_x, scene.render.resolution_y = size
    scene.render.resolution_percentage = 100
    if engine == 'eevee':
        scene.render.engine = 'BLENDER_EEVEE'
        scene.eevee.taa_render_samples = samples
    else:
        scene.render.engine = 'CYCLES'
        scene.cycles.samples = samples
        prefs = bpy.context.preferences.addons['cycles'].preferences
        prefs.compute_device_type = 'METAL'
        prefs.get_devices()
        for device in prefs.devices:
            device.use = True
        gpus = [device.name for device in prefs.devices if device.type != 'CPU']
        scene.cycles.device = 'GPU' if gpus else 'CPU'  # --factory-startup resets the preferences: no GPU, no fail
        print('cycles renders on', gpus or 'the CPU')
    exr = str(Path(out_png).with_suffix('.exr'))
    scene.render.image_settings.file_format = 'OPEN_EXR'
    scene.render.filepath = exr
    bpy.ops.render.render(write_still=True)
    linear = bpy.data.images.load(exr)
    width, height = linear.size
    pixels = np.empty(width * height * 4, np.float32)
    linear.pixels.foreach_get(pixels)
    pixels = pixels.reshape(-1, 4)
    pixels[:, :3] = aces(pixels[:, :3])
    pixels[:, 3] = 1
    shown = bpy.data.images.new('tone-mapped', width, height)
    shown.colorspace_settings.name = 'Non-Color'  # already encoded: store as is
    shown.pixels.foreach_set(pixels.ravel())
    shown.filepath_raw, shown.file_format = str(out_png), 'PNG'
    shown.save()
    print('rendered', out_png)


if __name__ == '__main__' and '--' in sys.argv:
    parser = argparse.ArgumentParser()
    parser.add_argument('link')
    parser.add_argument('--render')
    parser.add_argument('--engine', choices=('cycles', 'eevee'), default='cycles')
    parser.add_argument('--size', default='1600x900')
    parser.add_argument('--samples', type=int, default=64)
    parser.add_argument('--save', action='store_true')
    args = parser.parse_args(sys.argv[sys.argv.index('--') + 1 :])
    scene = bpy.context.scene
    apply_link(scene, args.link)
    if args.render:
        render(scene, args.render, args.engine, tuple(int(n) for n in args.size.split('x')), args.samples)
    if args.save:
        bpy.ops.wm.save_mainfile()
