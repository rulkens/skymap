"""Triangle meshes on disk: binary little-endian PLY, float32 xyz, uchar-counted int32 faces (the format
every cell mesh here uses), µm in the volume frame."""
from pathlib import Path

import numpy as np

FACE_RECORD = np.dtype([('n', 'u1'), ('i', '<i4', 3)])


def write_ply(path, vertices, faces):
    vertices = np.asarray(vertices, '<f4')
    header = (f'ply\nformat binary_little_endian 1.0\nelement vertex {len(vertices)}\n'
              'property float x\nproperty float y\nproperty float z\n'
              f'element face {len(faces)}\nproperty list uchar int vertex_indices\nend_header\n').encode('ascii')
    records = np.zeros(len(faces), FACE_RECORD)
    records['n'] = 3
    records['i'] = faces
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    with open(path, 'wb') as out:
        out.write(header)
        out.write(vertices.tobytes())
        out.write(records.tobytes())


def read_ply(path):
    """(vertices float64, faces int64) of a PLY written as above."""
    data = Path(path).read_bytes()
    end = data.index(b'end_header\n') + len(b'end_header\n')
    counts = {}
    for line in data[:end].decode('ascii').splitlines():
        words = line.split()
        if words[:1] == ['element']:
            counts[words[1]] = int(words[2])
    vertices = np.frombuffer(data, '<f4', counts['vertex'] * 3, end).reshape(-1, 3).astype(np.float64)
    faces = np.frombuffer(data, FACE_RECORD, counts['face'], end + counts['vertex'] * 12)
    if np.any(faces['n'] != 3):
        raise ValueError(f'{path}: not all faces are triangles')
    return vertices, faces['i'].astype(np.int64)


def ply_vertex_count(path):
    with open(path, 'rb') as f:
        head = f.read(512).decode('ascii', 'replace')
    return int(head.split('element vertex ')[1].split()[0])


def signed_volume(vertices, faces):
    """Enclosed volume, positive when the faces wind outward."""
    p = np.asarray(vertices, np.float64)[faces]
    return float(np.einsum('ij,ij->i', p[:, 0], np.cross(p[:, 1], p[:, 2])).sum() / 6)


def outward(vertices, faces):
    """`faces`, all reversed when the file as a whole winds inward: marching cubes over a field that is
    high inside winds every piece inward. Pieces keep their winding relative to each other, which the
    bake's cleanup reads (an inward piece nested in another is a cavity)."""
    return faces[:, [0, 2, 1]] if signed_volume(vertices, faces) < 0 else faces
