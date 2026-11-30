#!/usr/bin/env python3
"""Stage `em`: the electron-microscope image and the ganglion cell's mask round its cell body (soma),
at two scales: em/box40.npz, the measured body with a margin at 40 nm (finds the nucleus), and
em/stack20.npz, 20 nm over the cell's extent inside that box (the organelles). The box is placed and
sized by the body the `cells` stage measured (lib/cellBody.py), so no face of it cuts the body; every
organelle stage reads only this image, so anything outside the box can never exist.
About 0.4-0.8 GB transferred for a midget ganglion cell.
  python3 -I stages/fetchEm.py candidates/<name>.json"""
import sys
import time
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from lib.candidate import run_of, stage_args  # noqa: E402
from lib.cellBody import in_body, load_body  # noqa: E402
from lib.hfseg1 import MIP_20, MIP_40, VOXEL_40_UM, volume  # noqa: E402

BOX40 = 'em/box40.npz'
STACK20 = 'em/stack20.npz'
# The box reaches this far past the measured cell body. The body is measured on the lod-0 mesh closed
# into 0.3 µm voxels, so the segmentation's own body can sit a voxel or two outside it.
BOX_MARGIN_UM = 1.0
# A face cuts the cell body when more than this much of it lies on that face. A dendrite or the axon
# crossing a face carries no body voxels at all, so it passes; a cut body shows tens of µm².
BODY_CUT_UM2 = 5.0
# The 20 nm stack runs this far past the cell's voxels in the box, so the dilations and blurs below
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


def box(run, sid, origin, shape):
    """The 40 nm box at `origin`, read from the cache when it holds that very box."""
    path = run.cache / BOX40
    if path.exists():
        cached = np.load(path)
        if np.array_equal(cached['origin'], origin) and cached['em'].shape == tuple(shape):
            return cached['em'], cached['seg'].astype(bool)
    em40, cell40 = fetch_box(sid, origin, shape, MIP_40)
    np.savez_compressed(run.path(BOX40), em=em40, seg=cell40.astype(np.uint8), origin=origin)
    return em40, cell40


def body_cuts(cell40, origin40, body):
    """{face: µm² of cell body on it} for each of the box's six faces that cuts the cell body."""
    cuts = {}
    for axis in range(3):
        others = [a for a in range(3) if a != axis]
        pixel_um2 = float(np.prod(VOXEL_40_UM[others]))
        for side, index in (('min', 0), ('max', cell40.shape[axis] - 1)):
            at = np.insert(np.argwhere(np.take(cell40, index, axis=axis)), axis, index, axis=1)
            area = in_body(body, (origin40 + at + 0.5) * VOXEL_40_UM).sum() * pixel_um2
            if area > BODY_CUT_UM2:
                cuts['xyz'[axis] + side] = round(float(area), 1)
    return cuts


def fetch_em(run):
    sid = int(run.chain['ganglion'])
    body = load_body(run)
    origin40 = np.floor((body['minUm'] - BOX_MARGIN_UM) / VOXEL_40_UM).astype(int)
    shape40 = np.ceil((body['maxUm'] + BOX_MARGIN_UM) / VOXEL_40_UM).astype(int) - origin40
    # The nucleus mask reads every other voxel in x and y, so an even count there costs it nothing.
    shape40[:2] += shape40[:2] % 2
    print(f'box {shape40.tolist()} voxels at {np.round(origin40 * VOXEL_40_UM, 2).tolist()} µm,'
          f' round a cell body {np.round(body["maxUm"] - body["minUm"], 2).tolist()} µm across')
    em40, cell40 = box(run, sid, origin40, shape40)
    cuts = body_cuts(cell40, origin40, body)
    if cuts:
        raise SystemExit(f'{run.name}: the image box cuts the cell body ({cuts} µm²), so the organelles'
                         f' inside would stop at a flat plane. The segmented body reaches past the one'
                         f' measured from the mesh: raise BOX_MARGIN_UM.')

    inside = np.argwhere(cell40)
    margin = np.ceil(STACK_MARGIN_UM / VOXEL_40_UM).astype(int)
    lo = np.maximum(inside.min(0) - margin, 0)
    hi = np.minimum(inside.max(0) + 1 + margin, shape40)
    # 40 nm voxel i is 20 nm voxels 2i and 2i + 1 in x and y; z is the same section.
    to20 = np.array([2, 2, 1])
    origin20, shape20 = (origin40 + lo) * to20, (hi - lo) * to20
    em20, cell20 = fetch_box(sid, origin20, shape20, MIP_20)
    np.savez_compressed(run.path(STACK20), em=em20, cell=cell20, origin20=origin20)
    run.finish('em', dict(box40=dict(origin=origin40.tolist(), shape=shape40.tolist()),
                          cellBodyUm=dict(min=np.round(body['minUm'], 2).tolist(), max=np.round(body['maxUm'], 2).tolist()),
                          bodyCuts=cuts, stack20=dict(origin=origin20.tolist(), shape=shape20.tolist()),
                          cellVoxels20=int(cell20.sum())))


if __name__ == '__main__':
    fetch_em(run_of(stage_args(__doc__.splitlines()[0]).parse_args()))
