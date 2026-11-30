"""A cell's raw mesh as a filled voxel solid. Shared: the `cells` stage measures the cell body (soma)
on it and the chain bake re-surfaces whole cells from it."""
import numpy as np
from scipy import ndimage

# Closing seals the segmentation's holes up to about twice this many voxels; small cavities fill.
CLOSING_VOXELS = 2


def membrane_solid(vertices, faces, name, voxel_um):
    """The raw shell's surface marked into voxels, its holes closed and inside filled: a solid, kept as
    its largest piece (that drops the specks; cavity linings fill). No piece of the shell is dropped
    before: the raw meshes come in unwelded chunks, and a process crossing a chunk corner in small
    chunk pieces was cut off with them (candidate A lost its whole dendritic tree, 420 µm³)."""
    pad = (CLOSING_VOXELS + 3) * voxel_um
    origin = vertices[faces].reshape(-1, 3).min(0) - pad
    shape = np.ceil((vertices[faces].reshape(-1, 3).max(0) + pad - origin) / voxel_um).astype(int)
    shell = np.zeros(shape, bool)
    # Points on each triangle no farther apart than half a voxel, so the marked shell has no gaps.
    p = vertices[faces]
    longest = np.max(np.linalg.norm(p - p[:, [1, 2, 0]], axis=2), axis=1)
    steps = np.maximum(1, np.ceil(longest / (0.5 * voxel_um))).astype(int)
    for n in np.unique(steps):
        tri = p[steps == n]
        i, j = np.meshgrid(np.arange(n + 1), np.arange(n + 1), indexing='ij')
        keep = i + j <= n
        u, v = i[keep] / n, j[keep] / n
        points = (tri[:, None, 0] * (1 - u - v)[None, :, None] + tri[:, None, 1] * u[None, :, None]
                  + tri[:, None, 2] * v[None, :, None]).reshape(-1, 3)
        index = np.floor((points - origin) / voxel_um).astype(int)
        shell[index[:, 0], index[:, 1], index[:, 2]] = True
    ball = ndimage.generate_binary_structure(3, 1)
    closed = ndimage.binary_closing(shell, ball, CLOSING_VOXELS)
    solid = ndimage.binary_fill_holes(closed)
    pieces, count = ndimage.label(solid)
    sizes = np.bincount(pieces.ravel())
    sizes[0] = 0
    solid = pieces == np.argmax(sizes) if count > 0 else solid
    print(f'{name}: grid {shape.tolist()}, shell {shell.sum()} voxels, solid {solid.sum() * voxel_um ** 3:.0f} µm³'
          f' (filled {solid.sum() / max(closed.sum(), 1):.1f}x the closed shell), {count} pieces kept 1,'
          f' {(sizes.sum() - sizes.max()) * voxel_um ** 3:.2f} µm³ dropped')
    return solid, origin
