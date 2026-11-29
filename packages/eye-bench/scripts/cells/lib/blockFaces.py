"""Where the imaged block ends, and which faces a cell's mesh touches. The block's x faces are slanted
and ragged: their x was read off the segmentation (mip 1, the extent of labelled voxels per section,
averaged over three depth bands at y ~70, 150, 210 µm) at eleven sections and is interpolated in z
between them. The z faces are the first and last section. The y faces are not checked: the outer one
lies in the Henle fibre layer (every cone's fibre is modelled anyway) and the inner one, inside the
ganglion cell layer, cuts every ganglion cell's axon on its way to the nerve fibre layer."""
import numpy as np

FACE_Z_UM = np.array([3, 10, 20, 30, 45, 60, 80, 100, 120, 140, 148.])
FACE_X_MIN_UM = np.array([34.2, 37.5, 38.7, 41.3, 44.0, 48.3, 46.4, 47.5, 47.0, 46.4, 44.6])
FACE_X_MAX_UM = np.array([212.1, 213.6, 214.9, 217.0, 220.0, 224.5, 223.0, 223.6, 223.4, 223.4, 221.6])
Z_FIRST_UM, Z_LAST_UM = 0.05, 151.5
# A vertex this close to an x face is on it: the faces are ragged by about this much between sections.
X_TOLERANCE_UM = 1.6
# Within six sections of a z face: the segmentation thins out over the last few.
Z_TOLERANCE_UM = 0.3
# Fewer vertices than this on a face is the mesh grazing it, not cut by it.
CUT_MIN_VERTICES = 10
# A cone's Henle fibre always leaves the block toward the pit; the modelled-cone recipe takes over there.
ALLOWED_CUTS = {'cone': {'xmin'}, 'bipolar': set(), 'ganglion': set()}


def face_x(z):
    return np.interp(z, FACE_Z_UM, FACE_X_MIN_UM), np.interp(z, FACE_Z_UM, FACE_X_MAX_UM)


def face_cuts(vertices):
    """{face: vertex count} for each face the mesh (µm) touches with at least CUT_MIN_VERTICES."""
    x, z = vertices[:, 0], vertices[:, 2]
    lo, hi = face_x(z)
    counts = dict(xmin=(x < lo + X_TOLERANCE_UM).sum(), xmax=(x > hi - X_TOLERANCE_UM).sum(),
                  zmin=(z < Z_FIRST_UM + Z_TOLERANCE_UM).sum(), zmax=(z > Z_LAST_UM - Z_TOLERANCE_UM).sum())
    return {face: int(n) for face, n in counts.items() if n >= CUT_MIN_VERTICES}


def rejecting_cuts(role, cuts):
    """The faces in `cuts` that disqualify a cell of `role`."""
    return sorted(set(cuts) - ALLOWED_CUTS[role])


def clearance_um(x, z):
    """How far a point (µm) lies inside the block's x and z faces."""
    lo, hi = face_x(z)
    return float(min(x - lo, hi - x, z - Z_FIRST_UM, Z_LAST_UM - z))
