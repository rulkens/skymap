"""Where the ganglion cell's cell body (soma) is and how big it is, measured once in the `cells` stage
off its lod-0 mesh and read back by everything that needs it: the `em` stage places its image box by
it, the `surfaces` bake labels the body's faces by it. Measured here only, because two stages used to
guess it apart and both guessed wrong on candidate A's large soma: a fixed 10 µm half-cube left 5.8 µm
of it out of the image, and before that a fixed 12 µm sphere cut a body that reaches 18 µm."""
import numpy as np
from scipy import ndimage

from lib.voxelSolid import membrane_solid

BODY = 'body/cellBody.npz'
# The cell body is where a ball this wide fits inside the cell: the two midget somata hold 3.9 and 5.4 µm
# round the nucleus centre, candidate A's thickest dendrite trunk 2 µm 17 µm out (inscribed radii, measured).
BODY_BALL_RADIUS_UM = 2.5
# The cell's solid for that test, voxels (twice the bake's wall): the split needs no finer.
BODY_VOXEL_UM = 0.3


def measure_body(vertices, faces):
    """The cell body as `load_body` hands it back. Its mask is the ball's sweep, so it reaches up to a
    ball past the cell and a surface vertex always falls inside it; minUm/maxUm bound the body where it
    is cell, which is what the image box must hold."""
    solid, origin = membrane_solid(vertices, faces, 'cellBody', BODY_VOXEL_UM)
    core, _ = ndimage.label(ndimage.distance_transform_edt(solid) * BODY_VOXEL_UM > BODY_BALL_RADIUS_UM)
    sizes = np.bincount(core.ravel())
    sizes[0] = 0
    core = core == int(np.argmax(sizes))
    # The sweep (opening), one voxel more so the surface, on the solid's rim, falls inside.
    mask = ndimage.distance_transform_edt(~core) * BODY_VOXEL_UM <= BODY_BALL_RADIUS_UM + BODY_VOXEL_UM
    at = np.argwhere(mask & solid)
    lo, hi = at.min(0) * BODY_VOXEL_UM + origin, (at.max(0) + 1) * BODY_VOXEL_UM + origin
    print(f'cell body: {core.sum() * BODY_VOXEL_UM ** 3:.0f} µm³ where the ball fits,'
          f' {(mask & solid).sum() * BODY_VOXEL_UM ** 3:.0f} µm³ swept, {np.round(hi - lo, 2).tolist()} µm across')
    return dict(mask=mask, origin=origin, voxelUm=np.float64(BODY_VOXEL_UM), minUm=lo, maxUm=hi)


def save_body(path, body):
    np.savez_compressed(path, **body)


def load_body(run):
    """The measured cell body: mask, origin, voxelUm, minUm, maxUm (volume frame, µm)."""
    return dict(np.load(run.cache / BODY))


def in_body(body, points_um):
    """Which of `points_um` (volume frame) lie in the measured cell body."""
    index = np.floor((points_um - body['origin']) / body['voxelUm']).astype(int)
    inside = np.all((index >= 0) & (index < body['mask'].shape), axis=1)
    out = np.zeros(len(points_um), bool)
    out[inside] = body['mask'][tuple(index[inside].T)]
    return out
