"""retinaVesselLook.py: how a retinal vessel looks in the fundus photo, measured, then drawn.

The model is the photo's own cross-section: per kind (artery, vein, unknown) and width, the median
absorbance A = 1 - photo / vessel-free background across the vessel, per channel, against the
distance from its centreline in mm. It carries everything the photo shows without a physical
guess: Beer-Lambert darkening, the arteries' central reflex, the camera's blur (in mm, so a vessel
keeps the photo's softness anywhere on the map) and how thin vessels fade. A vessel is drawn by
looking up A at each texel's distance and the local width, times its own strength per channel
(1 = typical; fitted per real vessel, inherited when grown), and overlapping vessels take the
darkest, not the product: the photo shows no darkening where vessels cross or fork. Thinner than
measured: the thinnest profile scaled by width (a blur-limited line's darkening goes with its
blood). `measure` builds the table from the real graph; `rasterise` draws any vessel set, real or
grown, the same way.
"""
import numpy as np

from retinaMapGeometry import bilinear, map_of_xyz, map_xyz

KINDS = ('artery', 'vein', 'unknown')
# Profile table: widths (mm, log-spaced bin centres) by offsets across (mm).
WIDTH_BINS_MM = tuple(np.round(np.geomspace(0.018, 0.14, 12), 4))
OFFSET_REACH_MM, OFFSET_STEP_MM = 0.16, 0.004
# A bin of one kind with fewer samples than this leans on the kinds pooled.
MIN_SAMPLES = 400
# Absorbance is zero this far past the vessel's edge (mm), whatever the median's tail says.
TAIL_MM = (0.025, 0.05)
# Points this close to a vessel's ends are junction blobs and crossings: not measured.
END_SKIP_MM = 0.06
DRAW_MARGIN_MM = 0.05
# A cross-section's own centre is looked for this far either side of the skeleton's (mm).
CENTRE_SLACK_MM = 0.012
# A vessel's own strength is read from at least this many cross-sections, and kept in this range.
STRENGTH_MIN_POINTS = 10
STRENGTH_RANGE = (0.3, 2.0)


def offsets_mm():
    return np.arange(-OFFSET_REACH_MM, OFFSET_REACH_MM + 1e-9, OFFSET_STEP_MM)


def jacobian(xy, size):
    """mm per map pixel along x and along y (3-vectors) at map points xy (N, 2)."""
    return map_xyz(xy[:, 0] + 0.5, xy[:, 1], size) - map_xyz(xy[:, 0] - 0.5, xy[:, 1], size), \
        map_xyz(xy[:, 0], xy[:, 1] + 0.5, size) - map_xyz(xy[:, 0], xy[:, 1] - 0.5, size)


def across(v, size):
    """Map points, unit normals (map px) and mm per px along the normal, per vessel point."""
    xy = np.stack(map_of_xyz(v['xyz'], size), -1)
    tangent = np.gradient(xy, axis=0)
    tangent /= np.maximum(np.linalg.norm(tangent, axis=1, keepdims=True), 1e-9)
    normal = np.c_[-tangent[:, 1], tangent[:, 0]]
    jx, jy = jacobian(xy, size)
    mm_per_px = np.linalg.norm(jx * normal[:, :1] + jy * normal[:, 1:], axis=1)
    return xy, normal, mm_per_px


def sections(v, size, window, photo, background, use):
    """The photo's cross-sections of vessel v: (point indices, photo / background (n, offsets, 3)),
    for points away from its ends whose centre is on `use`."""
    x0, y0 = window[0], window[1]
    off = offsets_mm()
    xy, normal, mm_per_px = across(v, size)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(v['xyz'], axis=0), axis=1))]
    keep = (s > END_SKIP_MM) & (s < s[-1] - END_SKIP_MM)
    cx, cy = xy[:, 0] - 0.5 - x0, xy[:, 1] - 0.5 - y0
    inside = (cx > 0) & (cy > 0) & (cx < use.shape[1] - 1) & (cy < use.shape[0] - 1)
    keep &= inside
    keep[inside] &= use[cy[inside].astype(int), cx[inside].astype(int)]
    idx = np.nonzero(keep)[0]
    px = cx[idx, None] + (off[None, :] / mm_per_px[idx, None]) * normal[idx, :1]
    py = cy[idx, None] + (off[None, :] / mm_per_px[idx, None]) * normal[idx, 1:]
    return idx, bilinear(photo, px, py) / np.maximum(bilinear(background, px, py), 1e-5)


def centred(ratio, widths):
    """Each cross-section shifted so its green absorbance centroid (within the vessel's half
    width plus CENTRE_SLACK_MM) sits at offset 0: the skeleton's centreline wanders by a texel or
    so, which would blur a median profile beyond the photo's own softness."""
    off = offsets_mm()
    a = np.clip(1 - ratio[..., 1], 0, None)
    window = np.abs(off)[None, :] < 0.5 * widths[:, None] + CENTRE_SLACK_MM
    shift = (a * window * off[None, :]).sum(1) / np.maximum((a * window).sum(1), 1e-9)
    shift = np.clip(shift, -CENTRE_SLACK_MM, CENTRE_SLACK_MM)
    return np.stack([np.stack([np.interp(off + d, off, row[:, c]) for c in range(3)], -1) for d, row in zip(shift, ratio)])


def measure(vessels, size, window, photo, background, use):
    """The profile table from the real vessels over `photo` (window crop, linear RGB) on the
    pixels `use`. Returns dict(widths, offsets, absorb (kind, width, offset, channel), samples)."""
    off = offsets_mm()
    bins = np.log(WIDTH_BINS_MM)
    rows = [[[] for _ in WIDTH_BINS_MM] for _ in KINDS]
    for v in vessels:
        keep, ratio = sections(v, size, window, photo, background, use)
        if not len(keep):
            continue
        ratio = centred(ratio, v['w_mm'][keep])
        b = np.clip(np.round(np.interp(np.log(v['w_mm'][keep]), bins, np.arange(len(bins)))), 0, len(bins) - 1).astype(int)
        k = KINDS.index(v['kind'])
        for i, row in zip(b, ratio):
            rows[k][i].append(row)
    n_w, n_o = len(WIDTH_BINS_MM), len(off)
    count = np.array([[len(rows[k][i]) for i in range(n_w)] for k in range(len(KINDS))])
    pooled = [[r for k in range(len(KINDS)) for r in rows[k][i]] for i in range(n_w)]
    pooled_a = np.stack([1 - np.median(np.array(p), axis=0) if p else np.zeros((n_o, 3)) for p in pooled])
    absorb = np.zeros((len(KINDS), n_w, n_o, 3), np.float32)
    for k in range(len(KINDS)):
        for i in range(n_w):
            own = 1 - np.median(np.array(rows[k][i]), axis=0) if count[k, i] else pooled_a[i]
            share = min(count[k, i] / MIN_SAMPLES, 1.0)
            absorb[k, i] = share * own + (1 - share) * pooled_a[i]
    # Bins nobody filled borrow from the nearest filled one, scaled by width (see module doc).
    filled = np.nonzero([len(p) >= MIN_SAMPLES for p in pooled])[0]
    for i in range(n_w):
        if i not in filled:
            j = filled[np.argmin(np.abs(filled - i))]
            absorb[:, i] = absorb[:, j] * min(WIDTH_BINS_MM[i] / WIDTH_BINS_MM[j], 1.0)
    # Symmetric across the vessel, smoothed along width, and zero past the edge.
    absorb = 0.5 * (absorb + absorb[:, :, ::-1])
    smoothed = absorb.copy()
    smoothed[:, 1:-1] = 0.25 * absorb[:, :-2] + 0.5 * absorb[:, 1:-1] + 0.25 * absorb[:, 2:]
    edge = np.abs(off)[None, :] - 0.5 * np.array(WIDTH_BINS_MM)[:, None]
    window_fn = 1 - np.clip((edge - TAIL_MM[0]) / (TAIL_MM[1] - TAIL_MM[0]), 0, 1)
    absorb = np.clip(smoothed * window_fn[None, :, :, None], -0.2, 1.0)
    return dict(widths=np.array(WIDTH_BINS_MM), offsets=off, absorb=absorb, samples=count)


def fit_strengths(vessels, size, window, photo, background, use, table):
    """Each vessel's strength per channel: the least-squares gain on the table's absorbance that
    matches its own cross-sections (1 where it has too few to read). Sets v['strength'] and
    v['strength_read']."""
    off = offsets_mm()
    k_of = {kind: i for i, kind in enumerate(KINDS)}
    for v in vessels:
        keep, ratio = sections(v, size, window, photo, background, use)
        v['strength'], v['strength_read'] = np.ones(3), len(keep) >= STRENGTH_MIN_POINTS
        if not v['strength_read']:
            continue
        model = lookup(table, k_of[v['kind']], v['w_mm'][keep, None], np.abs(off)[None, :])
        seen = 1 - ratio
        v['strength'] = np.clip((model * seen).sum((0, 1)) / np.maximum((model * model).sum((0, 1)), 1e-9), *STRENGTH_RANGE)


def lookup(table, kind, w, d):
    """Absorbance (..., 3) of one kind (index) at widths w and distances d (mm)."""
    widths, off, a = table['widths'], table['offsets'], table['absorb'][kind]
    fi = np.clip(np.interp(np.log(np.maximum(w, 1e-4)), np.log(widths), np.arange(len(widths))), 0, len(widths) - 1.001)
    i0 = fi.astype(int)
    f = (fi - i0)[..., None]
    scale = np.minimum(w / widths[0], 1.0)[..., None]
    fo = np.clip((d - off[0]) / (off[1] - off[0]), 0, len(off) - 1.001)
    o0 = fo.astype(int)
    g = (fo - o0)[..., None]
    row = lambda i: a[i, o0] * (1 - g) + a[i, o0 + 1] * g
    return (row(i0) * (1 - f) + row(i0 + 1) * f) * scale


def rasterise(vessels, size, table, window=None):
    """Transmittance (H, W, 3) of the vessels over the background, and their coverage (alpha).
    Each vessel: dict(xyz (N, 3) mm, w_mm (N,), fade (N,) in 0..1, kind)."""
    x0w, y0w, x1w, y1w = window or (0, 0, size, size)
    shape = (y1w - y0w, x1w - x0w)
    absorb = np.zeros((*shape, 3), np.float32)
    cover = np.zeros(shape, np.float32)
    for v in vessels:
        k = KINDS.index(v['kind'])
        xy = np.stack(map_of_xyz(v['xyz'], size), -1)
        jx, jy = jacobian(xy, size)
        w = v['w_mm']
        fade = v.get('fade', np.ones(len(w)))
        strength = np.asarray(v.get('strength', np.ones(3)), np.float32)
        texel_mm = np.sqrt(np.linalg.norm(jx, axis=1) * np.linalg.norm(jy, axis=1))
        reach = (0.5 * w + DRAW_MARGIN_MM) / texel_mm + 2
        for i in range(len(xy) - 1):
            a, b = xy[i], xy[i + 1]
            pad = max(reach[i], reach[i + 1])
            bx0, by0 = int(max(min(a[0], b[0]) - pad, x0w)), int(max(min(a[1], b[1]) - pad, y0w))
            bx1, by1 = int(min(max(a[0], b[0]) + pad + 1, x1w)), int(min(max(a[1], b[1]) + pad + 1, y1w))
            if bx1 <= bx0 or by1 <= by0:
                continue
            # The texel's offset in mm on the local tangent plane, via the metric g = J^T J.
            ja, jb = 0.5 * (jx[i] + jx[i + 1]), 0.5 * (jy[i] + jy[i + 1])
            gxx, gxy, gyy = ja @ ja, ja @ jb, jb @ jb
            sx, sy = b[0] - a[0], b[1] - a[1]
            ss = gxx * sx * sx + 2 * gxy * sx * sy + gyy * sy * sy
            ux = (np.arange(bx0, bx1) + 0.5 - a[0])[None, :]
            uy = (np.arange(by0, by1) + 0.5 - a[1])[:, None]
            us = gxx * ux * sx + gxy * (ux * sy + uy * sx) + gyy * uy * sy
            t = np.clip(us / max(ss, 1e-18), 0, 1)
            dx, dy = ux - t * sx, uy - t * sy
            d = np.sqrt(np.maximum(gxx * dx * dx + 2 * gxy * dx * dy + gyy * dy * dy, 0))
            wi = w[i] + t * (w[i + 1] - w[i])
            fi = fade[i] + t * (fade[i + 1] - fade[i])
            sl = (slice(by0 - y0w, by1 - y0w), slice(bx0 - x0w, bx1 - x0w))
            np.maximum(absorb[sl], lookup(table, k, wi, d) * (fi[..., None] * strength), out=absorb[sl])
            np.maximum(cover[sl], np.clip((0.5 * wi - d) / texel_mm[i] + 0.5, 0, 1) * fi, out=cover[sl])
    return 1 - absorb, cover


def table_json(table):
    """The profile table for the sidecar: rounded, channel-last lists."""
    return dict(widthsMm=[float(w) for w in table['widths']], offsetsMm=[round(float(o), 4) for o in table['offsets']],
                kinds=list(KINDS), samples=table['samples'].tolist(), absorbance=np.round(table['absorb'], 4).tolist())
