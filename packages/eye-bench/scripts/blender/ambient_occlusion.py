"""Blender: per-vertex ambient occlusion for whole_eye.py's GLB, baked on the subdivided meshes the file
carries. The browser's lighting dims its ambient light by it (eye/light.wesl `ambientOcclusion`); Cycles
and Eevee find occlusion themselves, so eye_reference.py's twin reads none of it.
Cosine-weighted hemisphere rays from each vertex, a fixed spiral of directions turned per vertex by a
seeded angle (so the bake is the same every run), scored 1 - t / reach so occlusion fades with distance,
then lightly averaged over each vertex's edge neighbours to calm the ray count's noise.
"""
import math

import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

REACH_MM = 4.0  # a muscle ~1-3 mm thick shades the globe a few mm round it [M]
RAYS = 32  # with the smoothing below, the per-vertex noise stays under a few % [M]
LIFT_MM = 0.01  # under a muscle's 0.05 mm clearance from the globe (whole_eye.py), past the subdivided surface's own sag [M]
SMOOTHING_PASSES = 2
LAID_MM = 0.6  # tendonMelt.ts's GAP_MM[1]: closer than this a tendon lies on the globe and melts into it
SEED = 11


def mesh_arrays(mesh):
    """Positions, vertex normals, triangles and edges of an evaluated mesh, as numpy arrays."""
    count = len(mesh.vertices)
    co = np.empty(3 * count)
    normals = np.empty(3 * count)
    mesh.vertices.foreach_get('co', co)
    mesh.vertex_normals.foreach_get('vector', normals)
    mesh.calc_loop_triangles()
    tris = np.empty(3 * len(mesh.loop_triangles), dtype=np.int64)
    mesh.loop_triangles.foreach_get('vertices', tris)
    edges = np.empty(2 * len(mesh.edges), dtype=np.int64)
    mesh.edges.foreach_get('vertices', edges)
    return co.reshape(-1, 3), normals.reshape(-1, 3), tris.reshape(-1, 3), edges.reshape(-1, 2)


def tree_of(meshes):
    """One BVH over several meshes' triangles (each a tuple from mesh_arrays)."""
    verts, tris, offset = [], [], 0
    for co, _, tri, _ in meshes:
        verts.append(co)
        tris.append(tri + offset)
        offset += len(co)
    return BVHTree.FromPolygons(np.concatenate(verts).tolist(), np.concatenate(tris).tolist())


def ray_directions(normals, rng):
    """RAYS cosine-weighted unit directions per vertex about its normal: (count, RAYS, 3)."""
    k = np.arange(RAYS) + 0.5
    radius = np.sqrt(k / RAYS)
    phi = k * math.pi * (3 - math.sqrt(5)) + rng.uniform(0, 2 * math.pi, (len(normals), 1))
    local = np.stack([radius * np.cos(phi), radius * np.sin(phi), np.broadcast_to(np.sqrt(1 - radius**2), phi.shape)], -1)
    # Frisvad's frame about each normal (its pole case handled by the sign).
    n = normals / np.linalg.norm(normals, axis=1, keepdims=True)
    sign = np.where(n[:, 2] >= 0, 1.0, -1.0)
    a = -1 / (sign + n[:, 2])
    b = n[:, 0] * n[:, 1] * a
    t = np.stack([1 + sign * n[:, 0] ** 2 * a, sign * b, -sign * n[:, 0]], -1)
    s = np.stack([b, sign + n[:, 1] ** 2 * a, -n[:, 1]], -1)
    return local[..., :1] * t[:, None] + local[..., 1:2] * s[:, None] + local[..., 2:] * n[:, None]


def smoothed(values, arrays):
    edges, count = arrays[3], len(arrays[0])
    for _ in range(SMOOTHING_PASSES):
        total = np.zeros(count)
        degree = np.zeros(count)
        np.add.at(total, edges[:, 0], values[edges[:, 1]])
        np.add.at(total, edges[:, 1], values[edges[:, 0]])
        np.add.at(degree, edges.ravel(), 1)
        values = 0.5 * values + 0.5 * total / np.maximum(degree, 1)
    return values


def open_share(arrays, tree, cast_at=None, otherwise=None):
    """Unoccluded share of each vertex's ambient light (1 open, 0 buried) against `tree`, unsmoothed.
    With `cast_at`, only those vertices cast; the rest take `otherwise`."""
    co, normals, _, _ = arrays
    dirs = ray_directions(normals, np.random.default_rng(SEED)).tolist()
    origins = (co + LIFT_MM * normals / np.linalg.norm(normals, axis=1, keepdims=True)).tolist()
    share = np.ones(len(co)) if otherwise is None else np.array(otherwise, dtype=float)
    cast = tree.ray_cast
    for vertex in np.flatnonzero(cast_at) if cast_at is not None else range(len(co)):
        origin = Vector(origins[vertex])
        blocked = 0.0
        for d in dirs[vertex]:
            hit = cast(origin, Vector(d), REACH_MM)
            if hit[0] is not None:
                blocked += 1.0 - hit[3] / REACH_MM
        share[vertex] = 1.0 - blocked / RAYS
    return share


def near(arrays, tree):
    """True for vertices within REACH_MM of anything in `tree`."""
    find = tree.find_nearest
    return np.array([find(Vector(c), REACH_MM)[0] is not None for c in arrays[0].tolist()])


def write(mesh, values):
    """The `_OCCLUSION` point attribute (FLOAT2: without the muscles, with them); the glTF exporter
    writes it as a VEC2 float accessor (export_attributes) that parseEyeGlb reads."""
    attribute = mesh.attributes.new('_OCCLUSION', 'FLOAT2', 'POINT')
    attribute.data.foreach_set('vector', np.asarray(values, dtype=np.float32).ravel())


def standing(arrays, shell_tree):
    """The mesh less its triangles laid on the globe (every corner within LAID_MM of it): the browser
    sinks those into the sclera (tendonMelt.ts), so they shade nothing there."""
    co, normals, tris, edges = arrays
    find = shell_tree.find_nearest
    laid = np.array([find(Vector(c), LAID_MM)[0] is not None for c in co.tolist()])
    return co, normals, tris[~laid[tris].all(axis=1)], edges


def bake(shell, muscles):
    """Writes `_OCCLUSION` on the outer shell's mesh (without the muscles, with them) and on each muscle's
    and pulley's (the same value twice: everything, the globe and each other, shades them)."""
    shell_arrays = mesh_arrays(shell)
    muscle_arrays = [mesh_arrays(mesh) for mesh in muscles]
    shell_tree = tree_of([shell_arrays])
    everything = tree_of([shell_arrays, *(standing(arrays, shell_tree) for arrays in muscle_arrays)])
    alone = open_share(shell_arrays, shell_tree)
    # Away from every muscle the globe sees what it sees alone: only vertices near one cast again.
    with_muscles = open_share(shell_arrays, everything, near(shell_arrays, tree_of(muscle_arrays)), alone)
    write(shell, np.stack([smoothed(alone, shell_arrays), smoothed(with_muscles, shell_arrays)], 1))
    for mesh, arrays in zip(muscles, muscle_arrays):
        value = smoothed(open_share(arrays, everything), arrays)
        write(mesh, np.stack([value, value], 1))
