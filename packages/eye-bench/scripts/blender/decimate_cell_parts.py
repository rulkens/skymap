"""Blender: the cell bakes' decimation step (bakeGanglionChain.decimated). Reads <work>/jobs.json ([{name, ratio}]) and each
<work>/<name>.npz (v: vertices, f: triangles), collapses each part to its ratio with Blender's Decimate
modifier (deterministic for the same input) and writes <work>/<name>.dec.npz the same way.
  blender --background --factory-startup --python decimate_cell_parts.py -- <work>
"""
import json
import sys
from pathlib import Path

import bpy
import numpy as np

work = Path(sys.argv[sys.argv.index('--') + 1])
bpy.ops.wm.read_factory_settings(use_empty=True)
for job in json.loads((work / 'jobs.json').read_text()):
    data = np.load(work / f"{job['name']}.npz")
    vertices, faces = data['v'], data['f']
    mesh = bpy.data.meshes.new(job['name'])
    mesh.vertices.add(len(vertices))
    mesh.vertices.foreach_set('co', vertices.astype(np.float32).ravel())
    mesh.loops.add(faces.size)
    mesh.loops.foreach_set('vertex_index', faces.astype(np.int32).ravel())
    mesh.polygons.add(len(faces))
    mesh.polygons.foreach_set('loop_start', np.arange(0, faces.size, 3, dtype=np.int32))
    mesh.update(calc_edges=True)
    ob = bpy.data.objects.new(job['name'], mesh)
    bpy.context.scene.collection.objects.link(ob)
    modifier = ob.modifiers.new('decimate', 'DECIMATE')
    modifier.decimate_type = 'COLLAPSE'
    modifier.ratio = job['ratio']
    modifier.use_collapse_triangulate = True
    evaluated = ob.evaluated_get(bpy.context.evaluated_depsgraph_get())
    out = evaluated.to_mesh()
    out.calc_loop_triangles()
    co = np.empty(3 * len(out.vertices), np.float32)
    out.vertices.foreach_get('co', co)
    tris = np.empty(3 * len(out.loop_triangles), np.int32)
    out.loop_triangles.foreach_get('vertices', tris)
    np.savez(work / f"{job['name']}.dec.npz", v=co.reshape(-1, 3), f=tris.reshape(-1, 3))
    print(f"decimated {job['name']}: {len(faces)} -> {len(tris) // 3} triangles")
    evaluated.to_mesh_clear()
