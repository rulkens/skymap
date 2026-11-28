#!/usr/bin/env python3
"""buildFoveaDetail.py: the fovea's vessel net as smooth tubes, for a sharp close-up.

In: OCTA-500 subject 10334's plexus flow shares (octa500/derived/oct-10334-flow.npy, 9.87 um px), its
GT_LargeVessel and GT_FAZ labels, placed on the pit the relief bake uses (retina_disc.json relief.pit).
Out: data/raw/eye/retina/fovea_detail.png, SIZE² RGBA8 linear over SPAN_MM on the pit, TEXEL_UM per
texel, +x nasal, rows down = +B-scan. R = signed distance to the nearest superficial vessel's wall over
WALL_RANGE_UM; B = that vessel's radius over RADIUS_RANGE_UM; G = the deep plexus's blood chord over
DEEP_CHORD_RANGE_UM, softened by the tissue above it; A = the local mean capillary chord over
MEAN_CHORD_RANGE_UM. The net and the large vessels' course and width are [M]; their smooth course and
the FAZ ring are [S]. python3 -I packages/eye-bench/scripts/buildFoveaDetail.py [--preview <dir>]
"""
import argparse
import json
from pathlib import Path

import numpy as np

REPO = Path(__file__).resolve().parents[3]
DERIVED = REPO / 'data/raw/eye/octa500/derived'
LABELS = REPO / 'data/raw/eye/octa500/extracted/Label'
RETINA = REPO / 'data/raw/eye/retina'
# retina.wesl FOVEA_* and CAPILLARY_RADIUS_UM mirror these (eyeFoveaDetail.parity.test.ts).
SPAN_MM = 2.8
# Out past a wall as far as a slanted view widens the widest vessel (retina.wesl), in to its axis.
WALL_RANGE_UM = (-20.0, 24.0)
RADIUS_RANGE_UM = 20.0
DEEP_CHORD_RANGE_UM = 8.0
MEAN_CHORD_RANGE_UM = 8.0
# Capillaries 5-9 um across by their flow share [S, the parafovea's 5-10 um]; the large vessels that
# reach the window 15-40 um, their width read off GT_LargeVessel [M] within that span.
CAPILLARY_RADIUS_UM = (2.5, 4.5)
LARGE_RADIUS_UM = (7.5, 20.0)
# The label breaks a vessel for up to this long, which is closed; where one still ends inside the
# window it narrows to a capillary over LARGE_END_TAPER_UM, as it branches off into the net [S].
LABEL_BREAK_UM = 40.0
LARGE_END_TAPER_UM = 80.0
# Each plexus lies this far under the ILM, deepening over this span off the pit (smoothstep) [M: the
# flow-weighted depth in 10334's slabs, medians superficial 40, 63, 78, 85 um and deep 80, 124, 149,
# 159 um at 0.35, 0.57, 0.82 and 1.1 mm; the fits are within 7 um].
SUPERFICIAL_DEPTH_UM = (35.0, 85.0)
DEEP_DEPTH_UM = (70.0, 160.0)
PLEXUS_DEPTH_RAMP_MM = (0.1, 1.0)
# Tissue scatters a sheet over this share of its path past the superficial's head-on one, the sharp
# reference (about 3.4 deg); the deep sheet keeps this much contrast [S: softer and fainter in
# adaptive-optics images]. The bake blurs it head-on; the shader adds what a slanted view adds.
SCATTER_PER_UM = 0.06
DEEP_CONTRAST = 0.7
# The mean blood chord round a point, which the shader takes off so the capillaries keep the map's
# tone: over a few meshes (30-80 um across here) [S]. The large vessels stay out: the photo has none.
MEAN_SIGMA_UM = 40.0
TEXEL_UM = 2.0
SIZE = round(SPAN_MM * 1000 / TEXEL_UM)
# The flow share is smoothed this much (texels) and cut here to trace the net [S, read off previews].
SMOOTH_TEXELS = 2.5
VESSEL_SHARE = 0.18
# Spurs shorter than SPUR_UM are noise in a 10 um trace, as are islands shorter than ISLAND_UM and
# holes under PINHOLE_UM2 (a 23 um loop; the meshes here are 30-80 um across).
PINHOLE_UM2 = 400.0
SPUR_UM = 16.0
ISLAND_UM = 40.0
# A traced edge's course is smoothed along its length over this, its ends pinned: it takes the 10 um
# raster's steps off and keeps the bends of 30 um and up that capillaries make [S].
COURSE_SIGMA_UM = 9.0
SEGMENT_UM = 3.0
# The terminal ring sits just outside the FAZ outline, the capillary's own radius off it, on the
# label's polygon rounded over FAZ_ROUND_UM, and only where the scan's capillaries leave it open [S].
FAZ_RING_OFFSET_UM = 3.0
FAZ_ROUND_UM = 24.0
RING_GAP_UM = 14.0
EIGHT = np.ones((3, 3), bool)


def neighbours(skel):
    from scipy import ndimage as ndi
    return ndi.convolve(skel.astype(np.uint8), np.ones((3, 3), np.uint8), mode='constant') - skel


def prune(skel, steps):
    """Spurs up to `steps` texels long off: endpoints peeled `steps` times, the survivors regrown."""
    from scipy import ndimage as ndi
    peeled = skel.copy()
    for _ in range(steps):
        peeled &= ~(peeled & (neighbours(peeled) <= 1))
    grown = peeled
    for _ in range(steps):
        grown = ndi.binary_dilation(grown, EIGHT) & skel
    return grown


def drop_islands(skel, min_texels):
    from scipy import ndimage as ndi
    labels, n = ndi.label(skel, EIGHT)
    sizes = ndi.sum(skel, labels, np.arange(1, n + 1))
    return skel & np.isin(labels, 1 + np.flatnonzero(sizes >= min_texels))


def resample(image, pit, px_mm, order):
    """`image` (flow frame, [y, x]) on the detail grid; NaN off the scan."""
    from scipy import ndimage as ndi
    mm = (np.arange(SIZE) + 0.5 - SIZE / 2) * TEXEL_UM / 1000
    fy, fx = np.meshgrid(pit[1] + mm / px_mm, pit[0] + mm / px_mm, indexing='ij')
    out = ndi.map_coordinates(image, [fy, fx], order=order, mode='nearest')
    off = (fx < 0) | (fy < 0) | (fx > image.shape[1] - 1) | (fy > image.shape[0] - 1)
    return np.where(off, np.nan, out)


def trace(field, cut):
    """The centreline skeleton of a smoothed field cut at `cut`, pinholes, spurs and islands off."""
    from skimage.morphology import remove_small_holes, skeletonize
    vessels = remove_small_holes(field > cut, max_size=round(PINHOLE_UM2 / TEXEL_UM ** 2))
    skel = prune(skeletonize(vessels), round(SPUR_UM / TEXEL_UM))
    return drop_islands(skel, round(ISLAND_UM / TEXEL_UM))


def faz_ring(faz, skel):
    """A one-texel loop FAZ_RING_OFFSET_UM outside the FAZ outline, kept where it runs farther than
    RING_GAP_UM from the traced capillaries `skel`, then regrown along itself to meet them."""
    from scipy import ndimage as ndi
    from skimage.morphology import skeletonize
    inside = ndi.gaussian_filter(np.nan_to_num(faz), FAZ_ROUND_UM / TEXEL_UM) > 0.5
    outside_um = ndi.distance_transform_edt(~inside) * TEXEL_UM
    ring = (outside_um > 0) & (np.abs(outside_um - FAZ_RING_OFFSET_UM) <= TEXEL_UM / 2)
    ring = skeletonize(ndi.binary_closing(ring, EIGHT))
    open_ring = ring & (ndi.distance_transform_edt(~skel) * TEXEL_UM > RING_GAP_UM)
    for _ in range(round(RING_GAP_UM / TEXEL_UM)):
        open_ring = ndi.binary_dilation(open_ring, EIGHT) & ring
    return open_ring


def graph_edges(skel):
    """The skeleton as polylines ([n, 2] texel (y, x)) between its nodes (ends and junctions, a
    junction's texels merged to their centroid), nodes of degree 2 joined through; loops closed."""
    from scipy import ndimage as ndi
    nb = neighbours(skel) * skel
    node_px = skel & (nb != 2)
    node_of, n_nodes = ndi.label(node_px, EIGHT)
    centre = np.array(ndi.center_of_mass(node_px, node_of, np.arange(1, n_nodes + 1))).reshape(-1, 2)
    steps = [(dy, dx) for dy in (-1, 0, 1) for dx in (-1, 0, 1) if dy or dx]
    on = lambda y, x: 0 <= y < skel.shape[0] and 0 <= x < skel.shape[1] and skel[y, x]
    seen = np.zeros_like(skel)
    edges = []  # (node a, node b, [points])

    def walk(y, x, prev):
        """Along free texels (two neighbours each) to a node's texel, or round to the start."""
        path = [(y, x)]
        seen[y, x] = True
        while True:
            nxt = [(y + dy, x + dx) for dy, dx in steps if on(y + dy, x + dx) and (y + dy, x + dx) != prev]
            ends = [p for p in nxt if node_px[p]]
            if ends:
                return path, node_of[ends[0]]
            free = [p for p in nxt if not seen[p]]
            if not free:
                return path, 0
            prev, (y, x) = (y, x), free[0]
            path.append((y, x))
            seen[y, x] = True

    for y, x in zip(*np.nonzero(node_px)):
        a = node_of[y, x]
        for dy, dx in steps:
            p = (y + dy, x + dx)
            if on(*p) and not node_px[p] and not seen[p]:
                path, b = walk(*p, (y, x))
                if b != a or len(path) > 2:  # not a one-texel bump on a junction
                    edges.append([a, b, [centre[a - 1], *path, centre[b - 1]]])
    loops = [np.array(walk(y, x, None)[0], float) for y, x in zip(*np.nonzero(skel & ~node_px)) if not seen[y, x]]
    return join_through(edges), loops


def join_through(edges):
    """Edges meeting at a node of degree 2 (a kink the skeleton marked, not a branch) made one."""
    edges = {i: (a, b, [np.asarray(q, float) for q in p]) for i, (a, b, p) in enumerate(edges)}
    at = {}
    for i, (a, b, _) in edges.items():
        at.setdefault(a, []).append(i)
        at.setdefault(b, []).append(i)
    for node in list(at):
        if len(at[node]) != 2 or at[node][0] == at[node][1]:
            continue
        i, j = at.pop(node)
        a, b, p = edges[i]
        c, d, q = edges.pop(j)
        p, start = (p, a) if b == node else (p[::-1], b)
        q, end = (q, d) if c == node else (q[::-1], c)
        edges[i] = (start, end, p + q[1:])
        at[end] = [i if k == j else k for k in at[end]]
    return [np.array(p) for _, _, p in edges.values()]


def smooth_course(points, closed):
    """Resampled every SEGMENT_UM along its length and smoothed over COURSE_SIGMA_UM, ends pinned
    (odd reflection keeps them and their direction) or wrapped round for a loop."""
    from scipy import ndimage as ndi
    if closed:
        points = np.vstack([points, points[:1]])
    run = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(points, axis=0).T))]) * TEXEL_UM
    if run[-1] < SEGMENT_UM:
        return points
    at = np.linspace(0, run[-1], max(2, round(run[-1] / SEGMENT_UM) + 1))
    line = np.stack([np.interp(at, run, points[:, k]) for k in range(2)], 1)
    sigma = COURSE_SIGMA_UM / (run[-1] / (len(at) - 1))
    if closed:
        return ndi.gaussian_filter1d(line[:-1], sigma, axis=0, mode='wrap')
    pad = min(len(line) - 1, int(4 * sigma) + 1)
    padded = np.vstack([2 * line[0] - line[pad:0:-1], line, 2 * line[-1] - line[-2:-pad - 2:-1]])
    return ndi.gaussian_filter1d(padded, sigma, axis=0, mode='nearest')[pad:pad + len(line)]


def courses(skel):
    """Every edge and loop of the skeleton, smoothed: a list of ([n, 2] points, closed)."""
    edges, loops = graph_edges(skel)
    return [(smooth_course(p, False), False) for p in edges if len(p) > 1] + [(smooth_course(p, True), True) for p in loops]


def tapered(points, measure, span):
    """A radius along a course (um), the line fitted to `measure` (um, a field) along it, clamped."""
    from scipy import ndimage as ndi
    raw = ndi.map_coordinates(measure, points.T, order=1, mode='nearest')
    t = np.linspace(0, 1, len(points))
    fit = np.polyval(np.polyfit(t, raw, 1), t) if len(points) > 2 else np.full(len(points), raw.mean())
    return np.clip(fit, *span)


def rasterise(tubes):
    """Signed distance to the nearest tube wall (um) and that tube's radius at each texel, exact to
    the course's segments: per segment, the texels round it take the closer wall."""
    wall = np.full((SIZE, SIZE), WALL_RANGE_UM[1])
    radius = np.zeros((SIZE, SIZE))
    for points, r, closed in tubes:
        if closed:
            points, r = np.vstack([points, points[:1]]), np.concatenate([r, r[:1]])
        reach = (r.max() + WALL_RANGE_UM[1]) / TEXEL_UM
        for (p, q, rp, rq) in zip(points[:-1], points[1:], r[:-1], r[1:]):
            lo = np.maximum(np.floor(np.minimum(p, q) - reach).astype(int), 0)
            hi = np.minimum(np.ceil(np.maximum(p, q) + reach).astype(int) + 1, SIZE)
            if np.any(hi <= lo):
                continue
            yy, xx = np.mgrid[lo[0]:hi[0], lo[1]:hi[1]]  # texel centres, as the skeleton's indices
            d = q - p
            t = np.clip(((yy - p[0]) * d[0] + (xx - p[1]) * d[1]) / max(d @ d, 1e-12), 0, 1)
            at = np.hypot(yy - p[0] - t * d[0], xx - p[1] - t * d[1]) * TEXEL_UM
            tube_r = rp + t * (rq - rp)
            w = at - tube_r
            box = (slice(lo[0], hi[0]), slice(lo[1], hi[1]))
            closer = w < wall[box]
            wall[box] = np.where(closer, w, wall[box])
            radius[box] = np.where(closer, tube_r, radius[box])
    return np.clip(wall, *WALL_RANGE_UM), radius


def chord(wall, radius):
    """A tube's blood chord (um) along the view at each texel, as the shader draws it head-on."""
    d = wall + radius
    return 2 * np.sqrt(np.maximum(radius ** 2 - d ** 2, 0))


def deep_sheet(deep_chord):
    """The deep plexus's chord as the tissue above shows it head-on: blurred over SCATTER_PER_UM of
    its depth under the superficial there (two blurs mixed by the depth ramp), dimmed by DEEP_CONTRAST."""
    from scipy import ndimage as ndi
    r_mm = np.hypot(*np.meshgrid(*(2 * [(np.arange(SIZE) + 0.5 - SIZE / 2) * TEXEL_UM / 1000]), indexing='ij'))
    t = np.clip((r_mm - PLEXUS_DEPTH_RAMP_MM[0]) / (PLEXUS_DEPTH_RAMP_MM[1] - PLEXUS_DEPTH_RAMP_MM[0]), 0, 1)
    under = [deep - top for deep, top in zip(DEEP_DEPTH_UM, SUPERFICIAL_DEPTH_UM)]
    near, far = (ndi.gaussian_filter(deep_chord, SCATTER_PER_UM * um / TEXEL_UM) for um in under)
    return DEEP_CONTRAST * (near + t * t * (3 - 2 * t) * (far - near))


def to_byte(v, lo, hi):
    return np.round(np.clip((v - lo) / (hi - lo), 0, 1) * 255).astype(np.uint8)


def capillary_tubes(skel, smooth):
    """The traced capillaries' courses, each with its radius tapering by its flow share."""
    from scipy import ndimage as ndi
    top = np.percentile(smooth[skel], 95)
    strength = np.clip((ndi.gaussian_filter(smooth, 1.0) - VESSEL_SHARE) / (top - VESSEL_SHARE), 0, 1)
    span = CAPILLARY_RADIUS_UM[1] - CAPILLARY_RADIUS_UM[0]
    return [(p, tapered(p, CAPILLARY_RADIUS_UM[0] + span * strength, CAPILLARY_RADIUS_UM), c) for p, c in courses(skel)]


def large_tubes(large):
    """The large vessels' courses (GT_LargeVessel's centrelines, the label's short breaks closed),
    each with its half-width [M], narrowing to a capillary's where it ends inside the window."""
    from scipy import ndimage as ndi
    from scipy.spatial import cKDTree
    from skimage.morphology import disk
    mask = ndi.binary_closing(ndi.gaussian_filter(large, SMOOTH_TEXELS) > 0.5, disk(round(LABEL_BREAK_UM / 2 / TEXEL_UM)))
    half_um = ndi.distance_transform_edt(mask) * TEXEL_UM
    tubes = [(p, tapered(p, half_um, LARGE_RADIUS_UM), c) for p, c in courses(trace(mask.astype(float), 0.5))]
    for k, (points, radius, closed) in enumerate(tubes):
        others = cKDTree(np.vstack([p for j, (p, _, _) in enumerate(tubes) if j != k] or [[-1e9, -1e9]]))
        run = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(points, axis=0).T))]) * TEXEL_UM
        for end, along in ((points[0], run), (points[-1], run[-1] - run)):
            inside = np.all((end > LARGE_END_TAPER_UM / TEXEL_UM) & (end < SIZE - LARGE_END_TAPER_UM / TEXEL_UM))
            if not closed and inside and others.query(end)[0] * TEXEL_UM > 2 * LARGE_RADIUS_UM[1]:
                ease = np.clip(along / LARGE_END_TAPER_UM, 0, 1)
                radius[:] = CAPILLARY_RADIUS_UM[1] + (radius - CAPILLARY_RADIUS_UM[1]) * ease * (2 - ease)
    return tubes


def build(preview):
    from PIL import Image
    from scipy import ndimage as ndi
    flow = np.load(DERIVED / 'oct-10334-flow.npy').astype(np.float64)
    derived = json.loads((DERIVED / 'oct-10334.json').read_text())
    pit = json.loads((RETINA / 'retina_disc.json').read_text())['material']['relief']['pit']
    if pit['subject'] != derived['subject']:
        raise SystemExit(f"relief pit is subject {pit['subject']}, the flow is {derived['subject']}")
    crop = derived['crop']
    pit_px = (pit['pitCentrePx'][0] - crop, pit['pitCentrePx'][1] - crop)
    px_mm = 3.0 / 304
    # En-face labels are transposed against the volume (octa500/NOTES.md).
    label = lambda kind: resample((np.asarray(Image.open(LABELS / f"{kind}/{derived['subject']}.bmp").convert('L')).T > 127)
                                  [crop:-crop, crop:-crop].astype(np.float64), pit_px, px_mm, 1)
    shares = [resample(flow[k], pit_px, px_mm, 3) for k in range(2)]
    smooth = [ndi.gaussian_filter(np.nan_to_num(s), SMOOTH_TEXELS) for s in shares]
    skels = [trace(s, VESSEL_SHARE) for s in smooth]
    # Seen from the vitreous the two plexuses overlap, so the ring bridges gaps in both.
    skels[0] = skels[0] | faz_ring(label('GT_FAZ'), skels[0] | skels[1])
    capillaries = rasterise(capillary_tubes(skels[0], smooth[0]))
    large = large_tubes(np.nan_to_num(label('GT_LargeVessel')))
    large_wall, large_radius = rasterise(large)
    nearer = large_wall < capillaries[0]
    wall, radius = np.where(nearer, large_wall, capillaries[0]), np.where(nearer, large_radius, capillaries[1])
    deep = deep_sheet(chord(*rasterise(capillary_tubes(skels[1], smooth[1]))))
    off = np.isnan(shares[0])
    wall, radius, deep = np.where(off, WALL_RANGE_UM[1], wall), np.where(off, 0, radius), np.where(off, 0, deep)
    capillary_chord = np.where(off, 0, chord(*capillaries))
    mean = ndi.gaussian_filter(capillary_chord + deep, MEAN_SIGMA_UM / TEXEL_UM, mode='constant')
    for name, v, top in (('mean chord', mean, MEAN_CHORD_RANGE_UM), ('deep chord', deep, DEEP_CHORD_RANGE_UM),
                         ('radius', radius, RADIUS_RANGE_UM)):
        if v.max() > top:
            raise SystemExit(f'{name} {v.max():.2f} um over its {top} um range')
    rgba = np.dstack([to_byte(wall, *WALL_RANGE_UM), to_byte(deep, 0, DEEP_CHORD_RANGE_UM),
                      to_byte(radius, 0, RADIUS_RANGE_UM), to_byte(mean, 0, MEAN_CHORD_RANGE_UM)])
    RETINA.mkdir(parents=True, exist_ok=True)
    Image.fromarray(rgba, 'RGBA').save(RETINA / 'fovea_detail.png', optimize=True)
    widths = 2 * np.array([r.mean() for _, r, _ in large])
    print(f'fovea_detail.png {SIZE}x{SIZE}, {TEXEL_UM} um/texel; {len(large)} large vessels '
          f'{np.percentile(widths, 10):.0f}-{np.percentile(widths, 90):.0f} um across (10-90%), '
          f'max radius {radius.max():.1f} um, max deep chord {deep.max():.2f}, max mean {mean.max():.2f} um')
    if preview:
        write_previews(Path(preview), chord(wall, radius) + deep - mean)


def write_previews(out, above_mean):
    """What the shader draws head-on, roughly: green transmission through the net, in and out."""
    from PIL import Image
    out.mkdir(parents=True, exist_ok=True)
    image = np.round(np.clip(180 * np.exp(-2 * 25e-3 * above_mean), 0, 255)).astype(np.uint8)
    Image.fromarray(image).save(out / 'fovea-detail-full.png')
    c, h = SIZE // 2, 250
    Image.fromarray(image[c - h:c + h, c - h:c + h]).resize((1000, 1000), Image.BILINEAR).save(out / 'fovea-detail-1mm.png')
    Image.fromarray(image[c - 400:c - 250, c + 150:c + 300]).resize((900, 900), Image.BILINEAR).save(out / 'fovea-detail-300um.png')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--preview')
    build(parser.parse_args().preview)
