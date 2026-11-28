"""The browser's eye model (whole-eye-de98-shell.glb) read without Blender, and cut by a meridian plane.

The GLB keeps Blender's eye frame: corneal apex at the origin, +z out of the eye, 1 unit = 1 mm,
+x nasal, +y up (right eye). Plain float32 positions and index buffers: no compression extension.
"""
import json
import struct

import numpy as np

COMPONENT_DTYPES = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
TYPE_WIDTHS = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}


def read_glb(path):
    """[(mesh name, material name, positions (n, 3), triangles (m, 3))], one row per primitive."""
    data = open(path, 'rb').read()
    json_len = struct.unpack('<I', data[12:16])[0]
    doc = json.loads(data[20 : 20 + json_len])
    binary = data[20 + json_len + 8 :]

    def accessor(index):
        acc = doc['accessors'][index]
        view = doc['bufferViews'][acc['bufferView']]
        start = view.get('byteOffset', 0) + acc.get('byteOffset', 0)
        width = TYPE_WIDTHS[acc['type']]
        values = np.frombuffer(binary, COMPONENT_DTYPES[acc['componentType']], acc['count'] * width, start)
        return values.reshape(-1, width) if width > 1 else values

    rows = []
    for mesh in doc['meshes']:
        for prim in mesh['primitives']:
            material = doc['materials'][prim['material']]['name']
            rows.append((mesh['name'], material, accessor(prim['attributes']['POSITION']).astype(np.float64), accessor(prim['indices']).reshape(-1, 3)))
    return rows


def meridian_section(positions, triangles, azimuth):
    """Segments (k, 2, 2) in (r, z) where the half-plane at `azimuth` (radians from +x) cuts the triangles."""
    direction = np.array([np.cos(azimuth), np.sin(azimuth), 0.0])
    side = positions @ np.array([-direction[1], direction[0], 0.0])
    tri_side = side[triangles]
    crossing = (tri_side.min(axis=1) < 0) & (tri_side.max(axis=1) > 0)
    segments = []
    for tri in triangles[crossing]:
        cuts = []
        for a, b in ((tri[0], tri[1]), (tri[1], tri[2]), (tri[2], tri[0])):
            if (side[a] < 0) != (side[b] < 0):
                t = side[a] / (side[a] - side[b])
                cuts.append(positions[a] + t * (positions[b] - positions[a]))
        if len(cuts) == 2:
            segments.append([[c @ direction, c[2]] for c in cuts])
    segments = np.array(segments).reshape(-1, 2, 2)
    return segments[(segments[:, :, 0] >= 0).all(axis=1)]
