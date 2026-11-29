#!/usr/bin/env python3
"""Stage `nucleus`: the ganglion cell's nucleus from the EM, in three steps.
1. Mask (80 nm): lib/nucleusMask.py (chromatin's texture is smoother than the cytoplasm's).
2. Nuclear envelope: the mask's surface at 40 nm, each vertex moved along its normal onto the
   darkest line within 0.3 µm (the envelope's two membranes), weighted by how clear that line is,
   then smoothed. -> nucleus/nuclearEnvelope.ply (µm, volume frame, wound outward)
3. Nucleolus: the darkest body inside the envelope (80 nm, smoothed), grown one voxel into the
   still-dark rim. -> nucleus/nucleolus.ply
Also nucleus/mask80.npz (the mask and the filled cell, for the later stages).
  python3 -I stages/deriveNucleus.py candidates/<name>.json"""
import sys
from pathlib import Path

import numpy as np
from scipy import ndimage as ndi
from scipy.sparse import coo_matrix
from skimage.measure import marching_cubes

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from lib.candidate import run_of, stage_args  # noqa: E402
from lib.hfseg1 import VOXEL_20_UM, VOXEL_40_UM  # noqa: E402
from lib.meshIo import outward, signed_volume, write_ply  # noqa: E402
from lib.nucleusMask import VOXEL_80_UM, nucleus_mask  # noqa: E402
from stages.fetchEm import BOX40, STACK20  # noqa: E402

MASK80 = 'nucleus/mask80.npz'
ENVELOPE = 'nucleus/nuclearEnvelope.ply'
NUCLEOLUS = 'nucleus/nucleolus.ply'
# Envelope search: ±0.3 µm along the normal in 20 nm steps, a mild pull (25 grey levels at the
# ends) toward the mask's own surface, and a line counts as found from 8 grey levels darker than
# the profile's median, fully from 33.
SEARCH_UM, SEARCH_STEP_UM, PULL_GREY = 0.30, 0.02, 25
CONTRAST_FLOOR, CONTRAST_SPAN, WEIGHT_FLOOR = 8, 25, 0.02
# A vertex further than this off its neighbours' weighted mean is an outlier, pulled to it.
OUTLIER_UM = 0.12
OUTLIER_PASSES, DIFFUSION_PASSES, SHIFT_SMOOTHING_PASSES, TAUBIN_PASSES = 3, 60, 8, 6
TAUBIN_LAMBDA, TAUBIN_MU = 0.5, -0.53
# Nucleolus: grey below 126 (smoothed, 80 nm) is its dense core; it grows into grey below 134.
NUCLEOLUS_GREY, NUCLEOLUS_RIM_GREY = 126, 134
# The envelope reaches up to ~0.3 µm past the mask's box: the 80 nm grid is padded this many voxels.
ENVELOPE_PAD = 8
# Rays per face scattered on the envelope to mark it into voxels (seeded: a re-run is identical).
ENVELOPE_SAMPLES, ENVELOPE_SEED = 40, 0


def mask_on_stack(nucleus, origin40, em20, origin20):
    """The 80 nm mask, smoothed and resampled onto the 20 nm stack's grid (zeros outside it)."""
    smooth = ndi.gaussian_filter(nucleus.astype(np.float32), 1.0)
    lo = np.round((origin40 * VOXEL_40_UM - origin20 * VOXEL_20_UM) / VOXEL_20_UM).astype(int)
    fine = ndi.zoom(smooth, (4, 4, 1), order=1) > 0.5
    out = np.zeros(em20.shape, bool)
    target = tuple(slice(max(l, 0), min(l + s, e)) for l, s, e in zip(lo, fine.shape, em20.shape))
    source = tuple(slice(max(-l, 0), max(-l, 0) + (t.stop - t.start)) for l, t in zip(lo, target))
    out[target] = fine[source]
    return out


def neighbours(faces, count):
    a = np.r_[faces[:, 0], faces[:, 1], faces[:, 2], faces[:, 1], faces[:, 2], faces[:, 0]]
    b = np.r_[faces[:, 1], faces[:, 2], faces[:, 0], faces[:, 0], faces[:, 1], faces[:, 2]]
    graph = coo_matrix((np.ones(len(a)), (a, b)), shape=(count, count)).tocsr()
    graph.data[:] = 1
    return graph, np.asarray(graph.sum(1)).ravel()


def envelope(em_sub, mask_sub, origin_um):
    """The nuclear envelope's surface (µm, volume frame, float64) from the 20 nm crop round the mask."""
    nx, ny = em_sub.shape[0] // 2 * 2, em_sub.shape[1] // 2 * 2
    e2 = em_sub[:nx, :ny].astype(np.float32).reshape(nx // 2, 2, ny // 2, 2, -1).mean((1, 3))
    m2 = mask_sub[:nx, :ny].reshape(nx // 2, 2, ny // 2, 2, -1).mean((1, 3))
    sp = VOXEL_40_UM
    image = ndi.gaussian_filter(e2, (1.0, 1.0, 0.7))
    field = ndi.gaussian_filter(np.pad(m2, 3), (1.5, 1.5, 1.2))[3:-3, 3:-3, 3:-3]
    v, f, _, _ = marching_cubes(np.pad(field, 1), 0.5, spacing=tuple(sp), step_size=2)
    v -= sp
    gradient = np.stack(np.gradient(field, *sp), -1)

    def sample(a, p):
        return ndi.map_coordinates(a, (p / sp).T, order=1, mode='nearest')

    n = np.stack([sample(gradient[..., i], v) for i in range(3)], 1)
    n = -n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    ts = np.arange(-SEARCH_UM, SEARCH_UM + 0.001, SEARCH_STEP_UM)
    profile = np.stack([sample(image, v + n * t) for t in ts], 1)
    best = np.argmin(profile + PULL_GREY * np.abs(ts)[None] / SEARCH_UM, 1)
    contrast = np.median(profile, 1) - profile[np.arange(len(v)), best]
    graph, degree = neighbours(f, len(v))
    w = np.clip((contrast - CONTRAST_FLOOR) / CONTRAST_SPAN, 0, 1) + WEIGHT_FLOOR
    t = ts[best].copy()
    for _ in range(OUTLIER_PASSES):
        mean = (graph @ (w * t)) / np.maximum(graph @ w, 1e-9)
        t = np.where(np.abs(t - mean) > OUTLIER_UM, mean, t)
    for _ in range(DIFFUSION_PASSES):
        mean = (graph @ (w * t)) / np.maximum(graph @ w, 1e-9)
        t = w * t + (1 - w) * mean
    for _ in range(SHIFT_SMOOTHING_PASSES):
        t = 0.5 * t + 0.5 * (graph @ t) / degree
    out = v + n * t[:, None]
    for _ in range(TAUBIN_PASSES):
        out = out + TAUBIN_LAMBDA * ((graph @ out) / degree[:, None] - out)
        out = out + TAUBIN_MU * ((graph @ out) / degree[:, None] - out)
    numbers = dict(lineFoundShare=round(float((w >= 0.1).mean()), 3),
                   shiftUmP5P50P95=np.round(np.percentile(t, [5, 50, 95]), 3).tolist())
    return out + origin_um, f, numbers


def nucleolus(em_sub, origin_um, env_v, env_f):
    """The nucleolus surface (µm, volume frame) and its volume in voxels (µm³)."""
    nx, ny = em_sub.shape[0] // 4 * 4, em_sub.shape[1] // 4 * 4
    e4 = em_sub[:nx, :ny].astype(np.float32).reshape(nx // 4, 4, ny // 4, 4, -1).mean((1, 3))
    e4 = np.pad(e4, ENVELOPE_PAD, mode='edge')
    sp = VOXEL_80_UM
    org4 = origin_um - ENVELOPE_PAD * sp
    marked = np.zeros(e4.shape, bool)
    rng = np.random.default_rng(ENVELOPE_SEED)
    for _ in range(ENVELOPE_SAMPLES):
        r = rng.random((len(env_f), 2))
        r = np.where(r.sum(1, keepdims=True) > 1, 1 - r, r)
        a = env_v[env_f[:, 0]]
        p = a + r[:, :1] * (env_v[env_f[:, 1]] - a) + r[:, 1:] * (env_v[env_f[:, 2]] - a)
        i = np.round((p - org4) / sp).astype(int)
        i = i[((i >= 0) & (i < np.array(e4.shape))).all(1)]
        marked[tuple(i.T)] = True
    cube = np.ones((3, 3, 3), bool)
    inside = ndi.binary_erosion(ndi.binary_fill_holes(ndi.binary_dilation(marked, cube, iterations=2)), cube, iterations=2)
    core = ndi.binary_erosion(inside, iterations=2)
    grey = ndi.gaussian_filter(e4, (1.5, 1.5, 1.2))
    pieces, count = ndi.label((grey < NUCLEOLUS_GREY) & core)
    sizes = ndi.sum(np.ones_like(grey), pieces, range(1, count + 1))
    body = pieces == 1 + int(np.argmax(sizes))
    body = ndi.binary_fill_holes(ndi.binary_dilation(body, iterations=1, mask=inside & (grey < NUCLEOLUS_RIM_GREY)))
    field = np.pad(ndi.gaussian_filter(body.astype(np.float32), 0.8), 2)
    v, f, _, _ = marching_cubes(field, 0.5, spacing=tuple(sp))
    return v - 2 * sp + org4, f, float(body.sum() * sp.prod())


def derive_nucleus(run):
    box = np.load(run.cache / BOX40)
    stack = np.load(run.cache / STACK20)
    em20, origin20 = stack['em'], stack['origin20']
    nucleus80, filled80 = nucleus_mask(box['em'], box['seg'])
    np.savez_compressed(run.path(MASK80), nucleus=nucleus80, cell=filled80, origin40=box['origin'])
    mask_volume = float(nucleus80.sum() * VOXEL_80_UM.prod())

    on_stack = mask_on_stack(nucleus80, box['origin'], em20, origin20)
    where = np.argwhere(on_stack)
    lo, hi = where.min(0), where.max(0) + 1
    crop = tuple(slice(a, b) for a, b in zip(lo, hi))
    origin_um = origin20 * VOXEL_20_UM + lo * VOXEL_20_UM
    env_v, env_f, env_numbers = envelope(em20[crop], on_stack[crop], origin_um)
    write_ply(run.path(ENVELOPE), env_v, outward(env_v, env_f))
    nol_v, nol_f, nol_voxels = nucleolus(em20[crop], origin_um, env_v, env_f)
    write_ply(run.path(NUCLEOLUS), nol_v, outward(nol_v, nol_f))

    env_volume = abs(signed_volume(env_v, env_f))
    run.finish('nucleus', dict(
        maskVolumeUm3=round(mask_volume, 1), envelopeVolumeUm3=round(env_volume, 1),
        envelopeEquivalentDiameterUm=round((6 * env_volume / np.pi) ** (1 / 3), 2),
        envelopeExtentUm=np.round(env_v.max(0) - env_v.min(0), 2).tolist(),
        envelopeCentroidUm=np.round(env_v.mean(0), 2).tolist(), envelopeVertices=int(len(env_v)), **env_numbers,
        nucleolusVolumeUm3=round(abs(signed_volume(nol_v, nol_f)), 2), nucleolusVoxelVolumeUm3=round(nol_voxels, 2),
        nucleolusCentroidUm=np.round(nol_v.mean(0), 2).tolist(), nucleolusVertices=int(len(nol_v))))


if __name__ == '__main__':
    derive_nucleus(run_of(stage_args(__doc__.splitlines()[0]).parse_args()))
