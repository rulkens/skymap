#!/usr/bin/env python3
"""Stage `em`: the electron-microscope image and the ganglion cell's mask round its soma, at two scales:
em/box40.npz, a 20 µm cube at 40 nm round the soma (finds the nucleus), and em/stack20.npz, 20 nm
over the cell's extent inside that cube (the organelles). The cube starts on the table's soma point;
when a face of it cuts through the soma (the table point can sit several µm off the nucleus), it is
fetched again centred on the nucleus. About 0.4-0.6 GB transferred for a midget ganglion cell.
  python3 -I stages/fetchEm.py candidates/<name>.json"""
import sys
import time
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from lib.candidate import run_of, stage_args  # noqa: E402
from lib.hfseg1 import MIP_20, MIP_40, TABLE_UNIT_UM, VOXEL_40_UM, load_tables, volume  # noqa: E402
from lib.nucleusMask import nucleus_mask  # noqa: E402

BOX40 = 'em/box40.npz'
STACK20 = 'em/stack20.npz'
# Half the 40 nm cube's side: a foveal midget ganglion soma is 10-15 µm across, so a 20 µm cube round
# its centre holds the soma and nucleus whole.
BOX_HALF_UM = 10.0
# A cube face cuts the soma when the cell covers more than SOMA_CUT_UM2 of the face within
# SOMA_REACH_UM of the nucleus centre (a dendrite crossing there covers 1-3 µm², a cut soma tens).
SOMA_REACH_UM, SOMA_CUT_UM2 = 6.0, 5.0
# The 20 nm stack runs this far past the cell's voxels in the cube, so the dilations and blurs below
# never meet its edge.
STACK_MARGIN_UM = 0.3


def fetch_box(sid, origin, shape, scale):
    """(image uint8, cell mask bool) over `shape` voxels from `origin` (voxel indices at `scale`)."""
    region = tuple(slice(o, o + s) for o, s in zip(origin, shape))
    started = time.time()
    image = np.asarray(volume('image', scale['image'])[region])[..., 0]
    segmentation = np.asarray(volume('segmentation', scale['segmentation'])[region])[..., 0]
    print(f'{shape} voxels in {time.time() - started:.0f} s; cell voxels {int((segmentation == sid).sum())}')
    return image, segmentation == sid


def cube(run, sid, origin, shape):
    """The 40 nm cube at `origin`, read from the cache when it holds that very cube."""
    path = run.cache / BOX40
    if path.exists():
        box = np.load(path)
        if np.array_equal(box['origin'], origin) and box['em'].shape == tuple(shape):
            return box['em'], box['seg'].astype(bool)
    em40, cell40 = fetch_box(sid, origin, shape, MIP_40)
    np.savez_compressed(run.path(BOX40), em=em40, seg=cell40.astype(np.uint8), origin=origin)
    return em40, cell40


def soma_cuts(cell40, nucleus80):
    """{face: µm² of cell on it near the nucleus} for each x or z face of the cube that cuts the soma,
    and the nucleus centre (40 nm voxels in the cube)."""
    centre = np.argwhere(nucleus80).mean(0) * np.array([2, 2, 1])
    cuts = {}
    # Not the y faces: the primary dendrite leaves the soma through the outer one (tens of µm² of
    # cell there in both chains so far) and the axon through the inner one.
    for axis in (0, 2):
        others = [a for a in range(3) if a != axis]
        pixel_um2 = float(np.prod(VOXEL_40_UM[others]))
        for side, index in (('min', 0), ('max', cell40.shape[axis] - 1)):
            at = np.argwhere(np.take(cell40, index, axis=axis))
            reach = np.hypot(*((at - centre[others]) * VOXEL_40_UM[others]).T) < SOMA_REACH_UM
            area = reach.sum() * pixel_um2
            if area > SOMA_CUT_UM2:
                cuts['xyz'[axis] + side] = round(float(area), 1)
    return cuts, centre


def fetch_em(run):
    cells, _ = load_tables(run.tables)
    sid = int(run.chain['ganglion'])
    # Table units to 40 nm voxels, floored (an integer ratio: 4, 4, 1).
    row = cells.loc[sid]
    centre = np.array([row.x, row.y, row.z], np.int64) // np.round(VOXEL_40_UM / TABLE_UNIT_UM).astype(np.int64)
    half = np.round(BOX_HALF_UM / VOXEL_40_UM).astype(int)
    origin40, shape40 = centre - half, 2 * half
    em40, cell40 = cube(run, sid, origin40, shape40)
    cuts, nucleus_at = soma_cuts(cell40, nucleus_mask(em40, cell40)[0])
    recentred = None
    if cuts:
        print(f'the cube cuts the soma ({cuts}): fetched again round the nucleus')
        recentred = dict(cutsAtTablePoint=cuts, shiftUm=np.round((nucleus_at - half) * VOXEL_40_UM, 2).tolist())
        origin40 = origin40 + np.round(nucleus_at).astype(int) - half
        em40, cell40 = cube(run, sid, origin40, shape40)
        cuts, _ = soma_cuts(cell40, nucleus_mask(em40, cell40)[0])
        if cuts:
            print(f'warning: the soma still meets the cube ({cuts})')

    inside = np.argwhere(cell40)
    margin = np.ceil(STACK_MARGIN_UM / VOXEL_40_UM).astype(int)
    lo = np.maximum(inside.min(0) - margin, 0)
    hi = np.minimum(inside.max(0) + 1 + margin, shape40)
    # 40 nm voxel i is 20 nm voxels 2i and 2i + 1 in x and y; z is the same section.
    to20 = np.array([2, 2, 1])
    origin20, shape20 = (origin40 + lo) * to20, (hi - lo) * to20
    em20, cell20 = fetch_box(sid, origin20, shape20, MIP_20)
    np.savez_compressed(run.path(STACK20), em=em20, cell=cell20, origin20=origin20)
    run.finish('em', dict(box40=dict(origin=origin40.tolist(), shape=shape40.tolist()), recentred=recentred,
                          somaCuts=cuts, stack20=dict(origin=origin20.tolist(), shape=shape20.tolist()),
                          cellVoxels20=int(cell20.sum())))


if __name__ == '__main__':
    fetch_em(run_of(stage_args(__doc__.splitlines()[0]).parse_args()))
