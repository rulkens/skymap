"""The shared pool of cell meshes, `meshes/hfseg1_<type>_<id>_lod<N>.ply` (µm, volume frame): a cell is
fetched once whatever candidate needs it. Files from the earlier hand-run folders are adopted by hard
link (no copy, no download); a coarser level than the one asked for is never used, a finer one is."""
import os
import re
import time
from pathlib import Path

import numpy as np

from lib.hfseg1 import MESH_UNIT_UM, volume
from lib.meshIo import write_ply

# The folders the bench's first bakes downloaded into, by hand, before this pipeline.
LEGACY_DIRS = ('hfseg1-chain', 'hfseg1-neighbours', 'hfseg1-rings', 'hfseg1-sample')


def slug(cell_type):
    return re.sub(r'[^A-Za-z0-9]+', '_', cell_type).strip('_')


def _on_disk(folder, sid, lod):
    """The file for `sid` in `folder` at the level closest to `lod` that is not coarser, as (lod, path)."""
    found = []
    for p in Path(folder).glob(f'hfseg1_*_{sid}_lod*.ply'):
        level = int(p.stem.rsplit('_lod', 1)[1])
        if level <= lod:
            found.append((level, p))
    return max(found) if found else None


class MeshPool:
    def __init__(self, cells_root, pool):
        self.root, self.pool = Path(cells_root), Path(pool)
        self.pool.mkdir(parents=True, exist_ok=True)
        self.segmentation = None
        self.written_bytes = 0

    def get(self, sid, cell_type, lod):
        """The PLY of cell `sid` at `lod` or finer, and how it was got."""
        sid = int(sid)
        hit = _on_disk(self.pool, sid, lod)
        if hit:
            return hit[1], 'pool'
        for folder in LEGACY_DIRS:
            hit = _on_disk(self.root / folder, sid, lod)
            if hit:
                target = self.pool / hit[1].name
                os.link(hit[1], target)
                return target, f'adopted from {folder}'
        return self._download(sid, cell_type, lod)

    def _download(self, sid, cell_type, lod):
        if self.segmentation is None:
            self.segmentation = volume('segmentation', 0)
        started = time.time()
        level = lod
        while True:
            try:
                mesh = self.segmentation.mesh.get(sid, lod=level)
                break
            except Exception as error:  # noqa: BLE001 — a small cell offers fewer levels than asked
                if 'LOD' not in str(error) or level == 0:
                    raise
                level -= 1
        mesh = mesh[sid] if isinstance(mesh, dict) else mesh
        path = self.pool / f'hfseg1_{slug(cell_type)}_{sid}_lod{level}.ply'
        part = path.with_suffix('.part')
        write_ply(part, np.asarray(mesh.vertices, np.float64) * MESH_UNIT_UM, np.asarray(mesh.faces))
        part.rename(path)
        self.written_bytes += path.stat().st_size
        return path, f'downloaded lod{level} in {time.time() - started:.0f} s'

    def forget(self, path):
        """Drop a file this run downloaded that nothing will use (a rejected cell)."""
        Path(path).unlink(missing_ok=True)
