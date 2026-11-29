"""The ganglion cell's nucleus as a mask at 80 nm, from the 40 nm cube: inside the hole-filled cell,
chromatin's texture is smoother than the cytoplasm's (local standard deviation under Otsu's
threshold); the largest such region, opened and filled. The EM stage uses it to centre its cube on
the soma, the nucleus stage to trace the nuclear envelope from it."""
import numpy as np
from scipy import ndimage as ndi
from skimage.filters import threshold_otsu
from skimage.morphology import ball

VOXEL_80_UM = np.array([0.08, 0.08, 0.05])
# Texture scale (80 nm voxels): chromatin is even over ~0.25 µm, cytoplasm is not.
TEXTURE_SIGMA = (3, 3, 2.4)
# The cell mask has pits where neurites press into the soma; closing (voxels) seals them first.
CELL_CLOSING, NUCLEUS_OPENING, NUCLEUS_CLOSING = 4, 6, 3


def nucleus_mask(em40, cell40):
    """(nucleus, filled cell) at 80 nm: every other 40 nm voxel in x and y."""
    e2 = em40.astype(np.float32)[::2, ::2, :]
    m2 = cell40.astype(bool)[::2, ::2, :]
    mean = ndi.gaussian_filter(e2, TEXTURE_SIGMA)
    std = np.sqrt(np.maximum(ndi.gaussian_filter(e2 * e2, TEXTURE_SIGMA) - mean ** 2, 0))
    filled = ndi.binary_fill_holes(ndi.binary_closing(m2, ball(CELL_CLOSING)))
    smooth = ndi.binary_opening((std < threshold_otsu(std[filled])) & filled, ball(NUCLEUS_OPENING))
    pieces, count = ndi.label(smooth)
    sizes = ndi.sum(smooth, pieces, range(1, count + 1))
    nucleus = ndi.binary_fill_holes(pieces == 1 + int(np.argmax(sizes)))
    nucleus = ndi.binary_fill_holes(ndi.binary_closing(nucleus, ball(NUCLEUS_CLOSING)))
    return nucleus, filled
