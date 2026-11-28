"""retinaRelief.py: the retina's inner surface relief, height (um, toward the vitreous) and normal.

Height above the model's smooth ellipsoid = the foveal pit of a real OCT (OCTA-500 subject 10334,
another person's eye: its pit centred on the map's fovea, not registered) + a rounded ridge over
every larger vessel of the map's vessel graph, its height a fraction of the calibre measured on
OCTA-500's normals. The disc is left flat (no sourced rim swell) and no fine texture is added.
Normals: the height's slope on the surface, the map's local scale (mm per texel) accounted for.
"""
import math
from pathlib import Path
from types import SimpleNamespace

import numpy as np
from PIL import Image
from scipy import ndimage

from retinaMapGeometry import EDGE_PSI_DEG, map_xyz, polar_of, retina_point, surface_normal

OCT = Path(__file__).resolve().parents[3] / 'data/raw/eye/octa500/extracted/Label'
OCT_SUBJECT = 10334
# OCTA-500 3 mm scans: 304 A-scans over 3 mm, 640 rows over 2 mm (data/raw/eye/octa500/NOTES.md).
UM_PER_ASCAN, UM_PER_ROW = 3000 / 304, 2000 / 640
# The subject's own vessel bumps are cut (mask dilated this far, px) and filled from around; the
# rows' 3.1 um steps smoothed over OCT_SMOOTH_PX.
VESSEL_EXCLUDE_PX, OCT_SMOOTH_PX = 6, 5.0
# Reference surface: a plane fitted to the thickness on this ring about the pit (mm; a quadratic
# would bend up into a dome, as the thickness falls outward across the ring); the pit
# fades to it across PIT_BLEND_MM, a circle inside the square scan (pit 0.045 mm off its centre).
PIT_REFERENCE_MM, PIT_BLEND_MM = (1.25, 1.45), (1.05, 1.45)
# Ridge over a vessel of calibre w: height RIDGE_FRACTION * w, profile (1 - (d / R)^2)^2, R = w
# (half maximum at 0.54 w). Measured on the OCTA-500 3 mm adult normals (122 eyes, macular vessels
# 45-120 um): thickness bump 0.053-0.097 x lumen width per band, 0.075 fitted; half maximum at
# 0.5-0.8 w. Below ~45 um no bump is measurable: ridges fade in over RIDGE_MIN_MM.
RIDGE_FRACTION, RIDGE_RADIUS_WIDTHS, RIDGE_MIN_MM = 0.075, 1.0, (0.035, 0.05)
CALIBRE_SMOOTH_MM, JUNCTION_MM, SHORT_MM, BLOB_MM = 0.2, 0.08, 0.3, 0.06
RIDGE_CHUNK = 24


def smoothstep(x, lo, hi):
    t = np.clip((x - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


def arc_of_psi(psi):
    """Arc length (mm) along a meridian from the back pole; meridians are the surface's geodesics."""
    grid = np.linspace(0, math.radians(EDGE_PSI_DEG) * 1.5, 4000)
    pts = retina_point(grid, np.zeros_like(grid))
    return np.interp(psi, grid, np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))])


def oct_pit():
    """The OCT's foveal pit: height (um) = thickness (ILM to BM; BM taken as the smooth eye wall,
    the scan's own bow cancels) with its vessels cut, less the ring's plane, faded out; the pit
    centre (A-scan, B-scan px); raw ILM and BM depths (um, deeper = larger) for the profile proof."""
    import scipy.io
    layer = scipy.io.loadmat(OCT / f'GT_Layers/{OCT_SUBJECT}.mat')['Layer'].astype(np.float64)
    # The en-face masks are transposed against the layer array (NOTES.md).
    vessels = np.asarray(Image.open(OCT / f'GT_LargeVessel/{OCT_SUBJECT}.bmp')).T > 0
    thickness = (layer[5] - layer[0]) * UM_PER_ROW
    keep = ~ndimage.binary_dilation(vessels, iterations=VESSEL_EXCLUDE_PX)
    fill = ndimage.gaussian_filter(thickness * keep, 6) / np.maximum(ndimage.gaussian_filter(keep * 1.0, 6), 1e-6)
    clean = ndimage.gaussian_filter(np.where(keep, thickness, fill), OCT_SMOOTH_PX)
    low = ndimage.gaussian_filter(clean, 6)
    floor = low <= np.percentile(low[60:244, 60:244], 0.5)
    by, bx = np.argwhere(floor).mean(0)
    yy, xx = np.mgrid[:304, :304]
    x_mm, y_mm = (xx - bx) * UM_PER_ASCAN / 1000, -(yy - by) * UM_PER_ASCAN / 1000
    r = np.hypot(x_mm, y_mm)
    ring = (r >= PIT_REFERENCE_MM[0]) & (r <= PIT_REFERENCE_MM[1])
    basis = lambda x, y: np.stack([np.ones_like(x), x, y], -1)
    coef = np.linalg.lstsq(basis(x_mm[ring], y_mm[ring]), clean[ring], rcond=None)[0]
    height = (clean - basis(x_mm, y_mm) @ coef) * (1 - smoothstep(r, *PIT_BLEND_MM))
    # Pit depth and width: rim crest of the azimuth-median radial thickness profile.
    bins = np.arange(0, 1.45, 0.02)
    profile = np.array([np.median(clean[(r >= a) & (r < a + 0.02)]) for a in bins])
    k = int(np.argmax(profile))
    slope = np.degrees(np.arctan(np.abs(np.diff(profile)) / 20))
    stats = dict(subject=OCT_SUBJECT, pitCentrePx=[round(float(bx), 1), round(float(by), 1)],
                 pitOffScanCentreMm=round(float(np.hypot(bx - 151.5, by - 151.5) * UM_PER_ASCAN / 1000), 3),
                 centralThicknessUm=round(float(profile[0]), 1), rimThicknessUm=round(float(profile[k]), 1),
                 pitDepthUm=round(float(profile[k] - profile[0]), 1), rimToRimDiameterMm=round(float(2 * (bins[k] + 0.01)), 2),
                 maxSlopeDeg=round(float(slope.max()), 1), heightRangeUm=[round(float(height.min()), 1), round(float(height.max()), 1)])
    return SimpleNamespace(height=height, centre=(bx, by), ilm=layer[0] * UM_PER_ROW, bm=layer[5] * UM_PER_ROW, stats=stats)


def pit_height(pit, size, box):
    """The pit on the map texels inside box (y0, y1, x0, x1): the surface's geodesic polar coords
    (arc from the fovea, azimuth) laid on the scan, +x nasal = higher A-scan (right eye), +y up =
    lower B-scan (device convention, unverified)."""
    y0, y1, x0, x1 = box
    yy, xx = np.mgrid[y0:y1, x0:x1] + 0.5
    psi, phi = polar_of(map_xyz(xx, yy, size))
    s = arc_of_psi(psi) * 1000 / UM_PER_ASCAN
    return ndimage.map_coordinates(pit.height, [pit.centre[1] - s * np.sin(phi), pit.centre[0] + s * np.cos(phi)], order=1, cval=0.0)


def calibres(vessels):
    """Per vessel, the ridge's width along it. The mask's widths jitter by a pixel and swell into
    blobs at junctions and crossings (which would raise domes there), so: smoothed along the vessel
    (median, then Gaussian over CALIBRE_SMOOTH_MM), the last JUNCTION_MM at each end held at the
    width inside it; stretches between crossings (under SHORT_MM) take their median, capped at the
    widest long vessel within JUNCTION_MM; junction blobs (under BLOB_MM) none: their skeleton runs
    off the vessels' line, a lump beside the ridge, and the pieces' end caps bridge the gap."""
    from scipy.spatial import cKDTree
    out, arcs = [], []
    for v in vessels:
        w, xyz = np.asarray(v['w'], np.float64), v['xyz']
        arc = np.r_[0, np.cumsum(np.linalg.norm(np.diff(xyz, axis=0), axis=1))]
        arcs.append(arc[-1])
        if arc[-1] < SHORT_MM:
            out.append(np.full(len(w), float(np.median(w)) if arc[-1] >= BLOB_MM else 0.0))
            continue
        k = CALIBRE_SMOOTH_MM / max(arc[-1] / max(len(w) - 1, 1), 1e-6)
        w = ndimage.gaussian_filter1d(ndimage.median_filter(w, size=int(2 * (k // 2) + 1), mode='nearest'), k / 2, mode='nearest')
        inner = (arc >= JUNCTION_MM) & (arc <= arc[-1] - JUNCTION_MM)
        out.append(np.interp(arc, arc[inner], w[inner]))
    long = [i for i, a in enumerate(arcs) if a >= SHORT_MM]
    tree, long_w = cKDTree(np.concatenate([vessels[i]['xyz'] for i in long])), np.concatenate([out[i] for i in long])
    for i, v in enumerate(vessels):
        if BLOB_MM <= arcs[i] < SHORT_MM:
            near = [n for n in tree.query_ball_point(v['xyz'], JUNCTION_MM) if n]
            if near:
                out[i] = np.minimum(out[i], max(long_w[n].max() for n in near))
    return out


def ridges(size, vessels):
    """Ridge height (um) per texel, the max over every vessel segment's capsule; vessels: dicts
    with 'xyz' (N, 3) mm, 'w' (N,) mm (drawn calibre, a grown vessel's end fade included) and
    'real' (the photo's: its mask widths are cleaned by calibres; grown widths are smooth)."""
    out = np.zeros((size, size), np.float32)
    texel_min_mm = 0.5 * 11.0 * math.radians(EDGE_PSI_DEG) / (size / 2)
    real = [v for v in vessels if v['real']]
    widths = dict(zip(map(id, real), calibres(real)))
    for v in vessels:
        w = widths[id(v)] if v['real'] else np.asarray(v['w'], np.float64)
        w = w * smoothstep(w, *RIDGE_MIN_MM)
        for a in range(0, len(w) - 1, RIDGE_CHUNK):
            sl = slice(a, min(a + RIDGE_CHUNK + 1, len(w)))
            p, ws = v['xyz'][sl], w[sl]
            if ws.max() <= 0:
                continue
            reach = RIDGE_RADIUS_WIDTHS * ws.max()
            px = np.array(polar_of(p))
            r_tex = px[0] / math.radians(EDGE_PSI_DEG) * size / 2
            cx, cy = size / 2 + r_tex * np.cos(px[1]), size / 2 - r_tex * np.sin(px[1])
            m = int(math.ceil(reach / texel_min_mm)) + 1
            bx0, bx1 = max(int(cx.min()) - m, 0), min(int(cx.max()) + m + 1, size)
            by0, by1 = max(int(cy.min()) - m, 0), min(int(cy.max()) + m + 1, size)
            yy, xx = np.mgrid[by0:by1, bx0:bx1] + 0.5
            q = map_xyz(xx, yy, size)[..., None, :]
            s0, seg = p[:-1], np.diff(p, axis=0)
            t = np.clip(((q - s0) * seg).sum(-1) / np.maximum((seg * seg).sum(-1), 1e-12), 0, 1)
            dist = np.linalg.norm(q - (s0 + t[..., None] * seg), axis=-1)
            wt = ws[:-1] + t * np.diff(ws)
            u = np.clip(dist / np.maximum(RIDGE_RADIUS_WIDTHS * wt, 1e-9), 0, 1)
            h = (RIDGE_FRACTION * 1000 * wt * (1 - u * u) ** 2).max(-1)
            out[by0:by1, bx0:bx1] = np.maximum(out[by0:by1, bx0:bx1], h)
    return out


def height_field(size, vessels, pit):
    """(height um, ridge part) over the whole map."""
    ridge = ridges(size, vessels)
    half = int(math.ceil(PIT_BLEND_MM[1] * 1.05 / (10.0 * math.radians(EDGE_PSI_DEG) / (size / 2)))) + 2
    box = (size // 2 - half, size // 2 + half, size // 2 - half, size // 2 + half)
    height = ridge.copy()
    height[box[0]:box[1], box[2]:box[3]] += pit_height(pit, size, box)
    return height, ridge


def tangent_frame(xx, yy, size):
    """Per texel: t = unit map +x (increasing u), b = N x t (map up, orthogonalised), N = unit
    normal into the vitreous, and the texel steps Tx, Ty (mm per texel along +x and down a row)."""
    p = map_xyz(xx, yy, size)
    tx = map_xyz(xx + 0.5, yy, size) - map_xyz(xx - 0.5, yy, size)
    ty = map_xyz(xx, yy + 0.5, size) - map_xyz(xx, yy - 0.5, size)
    n = -surface_normal(p)
    t = tx / np.linalg.norm(tx, axis=-1, keepdims=True)
    return t, np.cross(n, t), n, tx, ty


def normals(height, size, rows=256):
    """Unit shading normal per texel in the tangent frame (t, b, N): first-order normal of the
    surface displaced by height (um) along N, slopes from the metric of the map's texel steps."""
    gy, gx = np.gradient(height.astype(np.float64) / 1000)
    out = np.zeros((size, size, 3), np.float32)
    for r0 in range(0, size, rows):
        yy, xx = np.mgrid[r0:r0 + rows, :size] + 0.5
        t, b, n, tx, ty = tangent_frame(xx, yy, size)
        a, c, k = (tx * tx).sum(-1), (ty * ty).sum(-1), (tx * ty).sum(-1)
        hx, hy = gx[r0:r0 + rows], gy[r0:r0 + rows]
        det = a * c - k * k
        alpha, beta = (c * hx - k * hy) / det, (a * hy - k * hx) / det
        v = n - alpha[..., None] * tx - beta[..., None] * ty
        v /= np.linalg.norm(v, axis=-1, keepdims=True)
        out[r0:r0 + rows] = np.stack([(v * t).sum(-1), (v * b).sum(-1), (v * n).sum(-1)], -1)
    return out
