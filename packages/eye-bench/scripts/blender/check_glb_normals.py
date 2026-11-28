"""Check a GLB mesh's normals against a surface of revolution. usage: check_glb_normals.py <glb> <node name>"""
import json
import struct
import sys

import numpy as np

data = open(sys.argv[1], 'rb').read()
json_len = struct.unpack('<I', data[12:16])[0]
doc = json.loads(data[20:20 + json_len])
bin_start = 20 + json_len + 8
node = next(n for n in doc['nodes'] if n.get('name') == sys.argv[2])
print('node', {k: v for k, v in node.items() if k != 'mesh'})
prim = doc['meshes'][node['mesh']]['primitives'][0]


def read(index):
    acc = doc['accessors'][index]
    view = doc['bufferViews'][acc['bufferView']]
    n = {'VEC3': 3, 'VEC2': 2, 'SCALAR': 1}[acc['type']]
    dtype = {5126: np.float32, 5123: np.uint16, 5125: np.uint32}[acc['componentType']]
    start = bin_start + view.get('byteOffset', 0) + acc.get('byteOffset', 0)
    return np.frombuffer(data, dtype, acc['count'] * n, start).reshape(-1, n)


pos, nor = read(prim['attributes']['POSITION']).astype(float), read(prim['attributes']['NORMAL']).astype(float)
axis = int(np.argmax(np.abs(nor[np.argmin(np.hypot(pos[:, 0], pos[:, 1]) if True else 0)])))
print('verts', len(pos), 'pos min', pos.min(0).round(3), 'max', pos.max(0).round(3), 'axis of the pole normal', axis)
others = [i for i in range(3) if i != axis]
rad = np.hypot(*pos[:, others].T)
n_rad = np.hypot(*nor[:, others].T)
tilt = np.degrees(np.arctan2(n_rad, np.abs(nor[:, axis])))
phi_p = np.arctan2(pos[:, others[1]], pos[:, others[0]])
phi_n = np.arctan2(nor[:, others[1]], nor[:, others[0]])
twist = np.degrees((phi_n - phi_p + np.pi) % (2 * np.pi) - np.pi)
for lo, hi in [(0, 0.05), (0.05, 0.2), (0.2, 0.5), (0.5, 1), (1, 2), (2, 4), (4, 8)]:
    m = (rad >= lo) & (rad < hi)
    if not m.any():
        continue
    fit = np.polyfit(rad[m], tilt[m], 1)
    resid = tilt[m] - np.polyval(fit, rad[m])
    sideways = np.abs(np.sin(np.radians(twist[m])) * n_rad[m])
    print(f'r {lo}-{hi} mm: {int(m.sum())} verts, tilt {tilt[m].min():.2f}..{tilt[m].max():.2f} deg, scatter about a line {resid.std():.3f} deg (max {np.abs(resid).max():.3f}), sideways normal max {np.degrees(sideways.max()):.3f} deg')
z = pos[:, axis]
m = (rad > 1.0) & (rad < 3.0)
coef = np.polyfit(rad[m] ** 2, z[m], 2)  # even polynomial fitted away from the apex
print('apex z', z[rad < 0.01], 'R from the 1-3 mm ring', round(-1 / (2 * coef[1]), 3))
for lo, hi in [(0, 0.01), (0.01, 0.15), (0.15, 0.3), (0.3, 0.5), (0.5, 0.8), (0.8, 1.2)]:
    k = (rad >= lo) & (rad < hi)
    if k.any():
        d = (z[k] - np.polyval(coef, rad[k] ** 2)) * 1000
        print(f'r {lo}-{hi}: {int(k.sum())} verts, height above the smooth fit {d.min():.2f}..{d.max():.2f} um')
