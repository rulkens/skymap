"""Live viewer: Blender --python live_view.py -- <model.blend> <viewer.blend>

The model is LINKED into a viewer file the builders never write, so the viewport camera, layout and
shading mode live in the viewer and survive every rebuild. A timer reloads the library when the model
file changes (mtime and size, stable for one tick: the writer may still be saving).
"""
import os
import sys

import bpy

model, viewer = [os.path.abspath(a) for a in sys.argv[sys.argv.index('--') + 1:][:2]]
TICK = 0.5


def lib():
    return next((l for l in bpy.data.libraries if os.path.abspath(bpy.path.abspath(l.filepath)) == model), None)


def link_new():
    """Link every collection the scene lacks, plus loose objects (the eye frame empty, the camera)."""
    have = {i.name for i in list(bpy.data.collections) + list(bpy.data.objects) if i.library}
    with bpy.data.libraries.load(model, link=True, relative=True) as (src, dst):
        dst.collections = [n for n in src.collections if n not in have]
        dst.objects = [n for n in src.objects if n not in have]
    root = bpy.context.scene.collection
    for c in dst.collections:
        if c:
            root.children.link(c)
    for o in dst.objects:
        if o and not o.users_collection:  # not inside a linked collection
            root.objects.link(o)


def drop_missing():
    """Unlink what a rebuild removed: a vanished linked datablock turns into an is_missing placeholder."""
    root = bpy.context.scene.collection
    for c in [c for c in root.children if c.library and c.is_missing]:
        root.children.unlink(c)
    for o in [o for o in root.objects if o.library and o.is_missing]:
        root.objects.unlink(o)


def copy_scene_settings():
    """The World is linked; render settings are copied from the model's scene (appended, read, removed)."""
    with bpy.data.libraries.load(model, link=False) as (src, dst):
        dst.scenes = src.scenes[:1]
    ms, sc = dst.scenes[0], bpy.context.scene
    sc.render.engine = ms.render.engine
    for attr in ('cycles', 'eevee'):
        for p in getattr(ms, attr).bl_rna.properties:
            if not p.is_readonly and p.identifier != 'rna_type' and 'pause' not in p.identifier:
                try:
                    setattr(getattr(sc, attr), p.identifier, getattr(getattr(ms, attr), p.identifier))
                except (AttributeError, TypeError):
                    pass
    for attr in ('view_transform', 'look', 'exposure', 'gamma'):
        setattr(sc.view_settings, attr, getattr(ms.view_settings, attr))
    world = ms.world.name if ms.world else None
    bpy.data.scenes.remove(ms)
    bpy.data.orphans_purge(do_recursive=True)  # the appended scene dragged its objects along
    if world:
        with bpy.data.libraries.load(model, link=True, relative=True) as (src, dst):
            dst.worlds = [world]
        sc.world = dst.worlds[0]


def frame_once():
    for win in bpy.context.window_manager.windows:
        for area in win.screen.areas:
            if area.type == 'VIEW_3D':
                with bpy.context.temp_override(window=win, area=area, region=area.regions[-1]):
                    bpy.ops.view3d.view_all()


def build_viewer():
    bpy.ops.wm.read_homefile(use_factory_startup=True)
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    for c in list(bpy.data.collections):
        bpy.data.collections.remove(c)
    link_new()
    copy_scene_settings()
    if not bpy.app.background:
        frame_once()
    bpy.ops.wm.save_as_mainfile(filepath=viewer)


def reload():
    l = lib()
    l.reload()
    link_new()
    drop_missing()
    print(f'[live_view] reloaded {os.path.basename(model)}: {len(l.users_id)} datablocks')


def stamp():
    st = os.stat(model)
    return st.st_mtime_ns, st.st_size


state = {'seen': None, 'pending': None}


def tick():
    try:
        now = stamp()
        if state['seen'] is None:
            state['seen'] = now
        elif now != state['seen']:
            if state['pending'] == now:  # unchanged for one more tick: the write is done
                state['seen'], state['pending'] = now, None
                reload()
            else:
                state['pending'] = now
    except Exception as e:  # a half-written or failed build must never kill the timer
        print(f'[live_view] reload failed: {e}')
    return TICK


if os.path.exists(viewer):
    bpy.ops.wm.open_mainfile(filepath=viewer)
else:
    build_viewer()
tick()  # records the starting stamp
bpy.app.timers.register(tick, first_interval=TICK)
