"""retinaVesselGraph.py: the real retinal vessel tree, read off the HRF experts' vessel mask.

In photo pixels: the mask's skeleton traced into edges between junctions and ends (spurs pruned),
width per point from the distance to the mask's edge, junctions told apart as forks or crossings
(two straight-through pairs), the edges joined into vessel trees through the forks only, rooted at
the optic disc, and each tree called artery, vein or unknown from its colour against the vessel-free
background. Used by buildRetinaMap.py; scipy + scikit-image (skeleton, distance transform).
"""
import math

import numpy as np
from scipy import ndimage as ndi
from skimage.morphology import skeletonize

NEIGHBOURS = [(-1, -1), (-1, 0), (-1, 1), (0, -1), (0, 1), (1, -1), (1, 0), (1, 1)]
# A skeleton end shorter than this many local widths is the mask's outline, not a vessel.
SPUR_WIDTHS = 2.0
# Two forks closer than this many widths are one crossing the skeleton split in two.
CROSSING_MERGE_WIDTHS = 1.6
# Longer shared stretches (up to this many widths) are a crossing when all four outer branches
# leave away from it (heading . bridge below CROSSING_AWAY_DOT, ~100 deg); at two forks in a row
# a daughter leaves beside the bridge at about the branch angle instead.
CROSSING_BRIDGE_WIDTHS = 5.0
CROSSING_AWAY_DOT = -0.17
# Branches of a crossing pair up straight through: heading change under this many degrees.
CROSSING_STRAIGHT_DEG = 45.0
# Headings are read over this length (px) from a junction, past the blob the junction smears.
HEADING_SKIP_PX, HEADING_SPAN_PX = 6.0, 30.0
# The skeleton's first width guess (2 * distance to background, less the 1 px that overstates);
# mask_widths then measures it across the mask, out to WIDTH_SCAN_PX either side.
WIDTH_BIAS_PX = 1.0
WIDTH_SCAN_PX, WIDTH_SCAN_STEP_PX = 24.0, 0.25
# Background for the colour reading: vessel-free photo blurred over ~2 widths of the widest vessel.
BACKGROUND_SIGMA_PX = 12.0
# Vessel kind is read from edges at least this wide (px; full weight at the second), where the
# two kinds separate in the data; thinner ones take their tree's call.
CONFIDENT_WIDTH_PX = (9.0, 16.0)
SCORE_MIN_GREEN_OD = 0.08
# Each link (fork, straight-through, crossing) pulls as hard as this much wide vessel (px) with
# a clear score; an edge whose summed evidence stays under UNKNOWN_FIELD_PX is 'unknown'.
LINK_PULL_PX = 120.0
UNKNOWN_FIELD_PX = 40.0


def trace(mask):
    """Skeleton of `mask` as (nodes, edges): node = (x, y, member pixel count), edge = dict(a, b,
    pts (N, 2) x, y photo px, widths (N,) px), ends included in pts."""
    sk = skeletonize(mask)
    width = np.maximum(2 * ndi.distance_transform_edt(mask) - WIDTH_BIAS_PX, 1.0)
    count = ndi.convolve(sk.astype(np.int32), np.ones((3, 3), np.int32), mode='constant') - 1
    node_px = sk & (count != 2)
    labels, n_nodes = ndi.label(node_px, structure=np.ones((3, 3)))
    ys, xs = np.nonzero(node_px)
    centre = np.zeros((n_nodes + 1, 2))
    np.add.at(centre, labels[ys, xs], np.c_[xs, ys])
    members = np.bincount(labels[ys, xs], minlength=n_nodes + 1)
    centre[1:] /= members[1:, None]
    nodes = [(centre[i, 0], centre[i, 1]) for i in range(1, n_nodes + 1)]
    h, w = sk.shape
    visited = np.zeros_like(sk)
    edges = []

    def walk(y, x, py, px):
        """Along pixels with two neighbours from (y, x), (py, px) behind, to the next node."""
        path = [(px, py)]
        while not labels[y, x]:
            path.append((x, y))
            visited[y, x] = True
            ahead = [(y + dy, x + dx) for dy, dx in NEIGHBOURS
                     if 0 <= y + dy < h and 0 <= x + dx < w and sk[y + dy, x + dx] and (y + dy, x + dx) != (py, px)]
            if not ahead:
                return path, None
            py, px, (y, x) = y, x, ahead[0]
        path.append((x, y))
        return path, labels[y, x] - 1

    for y0, x0 in zip(ys, xs):
        a = labels[y0, x0] - 1
        for dy, dx in NEIGHBOURS:
            y, x = y0 + dy, x0 + dx
            if not (0 <= y < h and 0 <= x < w) or not sk[y, x] or labels[y, x] or visited[y, x]:
                continue
            path, b = walk(y, x, y0, x0)
            if b is None:
                continue
            pts = np.array(path, float)
            pts[0], pts[-1] = nodes[a], nodes[b]
            px = np.array(path[1:-1] or path, int)
            wd = width[px[:, 1], px[:, 0]]
            edges.append(dict(a=a, b=b, pts=pts, widths=np.interp(np.linspace(0, 1, len(pts)), np.linspace(0, 1, len(wd)), wd)))
    # Node-to-node touching (adjacent node clusters) leaves no edge: fine, they are one junction.
    return nodes, edges


def length(pts):
    return float(np.linalg.norm(np.diff(pts, axis=0), axis=1).sum())


def degrees(n_nodes, edges):
    deg = np.zeros(n_nodes, int)
    for e in edges:
        deg[e['a']] += 1
        deg[e['b']] += 1
    return deg


def prune(nodes, edges):
    """Drop spurs (see SPUR_WIDTHS), then join edges through nodes left with two."""
    while True:
        deg = degrees(len(nodes), edges)
        keep = []
        dropped = False
        for e in edges:
            end = deg[e['a']] == 1 or deg[e['b']] == 1
            other_deg = max(deg[e['a']], deg[e['b']])
            if end and other_deg >= 3 and length(e['pts']) < SPUR_WIDTHS * float(np.max(e['widths'])):
                dropped = True
                continue
            if e['a'] == e['b'] and length(e['pts']) < 3 * float(np.max(e['widths'])):
                dropped = True
                continue
            keep.append(e)
        edges = keep
        edges, merged = join_through(len(nodes), edges)
        if not dropped and not merged:
            return nodes, edges


def join_through(n_nodes, edges):
    deg = degrees(n_nodes, edges)
    merged = False
    for node in np.nonzero(deg == 2)[0]:
        pair = [e for e in edges if node in (e['a'], e['b'])]
        if len(pair) != 2 or pair[0] is pair[1]:
            continue
        e1, e2 = pair
        p1, w1 = (e1['pts'], e1['widths']) if e1['b'] == node else (e1['pts'][::-1], e1['widths'][::-1])
        p2, w2 = (e2['pts'], e2['widths']) if e2['a'] == node else (e2['pts'][::-1], e2['widths'][::-1])
        a = e1['a'] if e1['b'] == node else e1['b']
        b = e2['b'] if e2['a'] == node else e2['a']
        edges = [e for e in edges if e is not e1 and e is not e2]
        edges.append(dict(a=a, b=b, pts=np.vstack([p1, p2[1:]]), widths=np.r_[w1, w2[1:]]))
        merged = True
    return edges, merged


def heading_from(e, node):
    """Unit direction leaving `node` along edge e, read past the junction blob."""
    pts = e['pts'] if e['a'] == node else e['pts'][::-1]
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]
    lo = min(HEADING_SKIP_PX, s[-1] * 0.3)
    hi = min(HEADING_SKIP_PX + HEADING_SPAN_PX, s[-1])
    p0, p1 = np.interp(lo, s, pts[:, 0]), np.interp(lo, s, pts[:, 1])
    q0, q1 = np.interp(hi, s, pts[:, 0]), np.interp(hi, s, pts[:, 1])
    d = np.array([q0 - p0, q1 - p1])
    if np.linalg.norm(d) < 1e-6:
        d = pts[-1] - pts[0]
    return d / max(np.linalg.norm(d), 1e-9)


def end_width(e, node, span_px=40.0):
    """Median width over the first `span_px` from `node`, past the junction blob."""
    pts, wd = (e['pts'], e['widths']) if e['a'] == node else (e['pts'][::-1], e['widths'][::-1])
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]
    sel = (s > HEADING_SKIP_PX) & (s < HEADING_SKIP_PX + span_px)
    return float(np.median(wd[sel] if sel.any() else wd))


def merge_crossings(nodes, edges):
    """Flag as 'bridge' each short edge between two forks that is the shared stretch of two
    vessels crossing (see CROSSING_*): its ends are then one crossing node, the bridge drawn
    but linked to neither vessel."""
    deg = degrees(len(nodes), edges)
    at = [[] for _ in nodes]
    for i, e in enumerate(edges):
        at[e['a']].append(i)
        at[e['b']].append(i)
    alias = list(range(len(nodes)))

    def find(i):
        while alias[i] != i:
            alias[i] = alias[alias[i]]
            i = alias[i]
        return i

    def outer_lead_away(e, node):
        """Both other branches at `node` leave on the far side of the bridge e."""
        into = heading_from(e, node)
        others = [j for j in at[node] if edges[j] is not e]
        return len(others) == 2 and all(float(np.dot(heading_from(edges[j], node), into)) < CROSSING_AWAY_DOT for j in others)

    for e in sorted(edges, key=lambda e: length(e['pts'])):
        if e['a'] == e['b'] or deg[e['a']] != 3 or deg[e['b']] != 3:
            continue
        span, wide = length(e['pts']), float(np.max(e['widths']))
        if span < CROSSING_MERGE_WIDTHS * wide or span < CROSSING_BRIDGE_WIDTHS * wide and outer_lead_away(e, e['a']) and outer_lead_away(e, e['b']):
            if find(e['a']) != find(e['b']):
                alias[find(e['b'])] = find(e['a'])
                e['bridge'] = True
    for e in edges:
        e['a'], e['b'] = find(e['a']), find(e['b'])
    return edges


def junction_links(n_nodes, edges, inside_disc):
    """Per node, which of its edges continue each other: all of them at a fork, the straight
    pairs at a crossing (4+ branches), none inside the disc. Returns (pairs, apart, kinds per
    node): apart = one edge of each of a crossing's two vessels."""
    at = [[] for _ in range(n_nodes)]
    for i, e in enumerate(edges):
        if e.get('bridge'):
            continue
        at[e['a']].append(i)
        if e['b'] != e['a']:
            at[e['b']].append(i)
    pairs, apart, kinds = [], [], {}
    for node, members in enumerate(at):
        if len(members) < 2 or inside_disc[node]:
            continue
        if len(members) == 3:
            kinds[node] = 'fork'
            pairs += [(members[0], members[1]), (members[0], members[2])]
            continue
        if len(members) == 2:
            kinds[node] = 'through'
            pairs.append((members[0], members[1]))
            continue
        kinds[node] = 'crossing'
        heads = {i: heading_from(edges[i], node) for i in members}
        free, straight = set(members), []
        cands = sorted((float(np.dot(heads[i], heads[j])), i, j) for k, i in enumerate(members) for j in members[k + 1:])
        for dot, i, j in cands:
            if i in free and j in free and dot < -math.cos(math.radians(CROSSING_STRAIGHT_DEG)):
                straight.append((i, j))
                free -= {i, j}
        pairs += straight
        # The two vessels of a crossing are of opposite kinds: an artery never crosses an artery.
        if len(straight) == 2:
            apart.append((straight[0][0], straight[1][0]))
        # A branch left over forks off whichever straight vessel it leaves most smoothly.
        for i in free:
            best = max((j for j in members if j != i), key=lambda j: -float(np.dot(heads[i], heads[j])))
            pairs.append((i, best))
    return pairs, apart, kinds


def components(n_edges, pairs):
    parent = list(range(n_edges))

    def find(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    for i, j in pairs:
        parent[find(i)] = find(j)
    return [find(i) for i in range(n_edges)]


def edge_colour(edges, photo, vessels, fov):
    """Per edge, median optical density -ln(I / background) along its centreline, (R, G, B);
    background = vessel-free photo nearby (normalised blur over BACKGROUND_SIGMA_PX)."""
    free = fov & ~ndi.binary_dilation(vessels, iterations=4)
    weight = np.maximum(ndi.gaussian_filter(free.astype(np.float32), BACKGROUND_SIGMA_PX), 1e-4)
    background = np.stack([ndi.gaussian_filter(photo[..., c] * free, BACKGROUND_SIGMA_PX) / weight for c in range(3)], -1)
    for e in edges:
        p = np.round(e['pts']).astype(int)
        ok = fov[p[:, 1], p[:, 0]]
        if ok.sum() < 3:
            e['od'] = None
            continue
        x, y = p[ok, 0], p[ok, 1]
        e['od'] = np.median(-np.log(np.maximum(photo[y, x], 1e-4) / np.maximum(background[y, x], 1e-4)), axis=0)
    return background


def vein_score(e):
    """Red density per green density: venous blood (~50 % saturated) absorbs red several times
    more than arterial, while green absorbs alike; so veins read higher. None when too faint."""
    if e['od'] is None or e['od'][1] < SCORE_MIN_GREEN_OD:
        return None
    return float(e['od'][0] / e['od'][1])


def classify(edges, pairs, apart):
    """Label every edge artery / vein / unknown: each edge's own vein score (weighted by how wide
    and long it is) plus a pull of LINK_PULL_PX toward the label of every edge it continues and
    away from the vessel it crosses, relaxed to a fixed point (iterated conditional modes). One
    wrong link cannot flip a long wide vessel; a thin one takes its neighbours' call. Sets
    e['kind'], e['tree'] (its vessel tree: joined through links that agree); returns stats."""
    for e in edges:
        e['score'] = vein_score(e)
        w = float(np.median(e['widths']))
        wide = float(np.clip((w - CONFIDENT_WIDTH_PX[0]) / (CONFIDENT_WIDTH_PX[1] - CONFIDENT_WIDTH_PX[0]), 0, 1))
        e['confidence'] = 0.0 if e['score'] is None else length(e['pts']) * wide
    scored = [e for e in edges if e['confidence'] > 0]
    s = np.array([e['score'] for e in scored])
    c = np.array([e['confidence'] for e in scored])
    lo, hi = np.percentile(s, [20, 80])
    for _ in range(50):
        cut = 0.5 * (lo + hi)
        lo = float((s * c)[s < cut].sum() / c[s < cut].sum())
        hi = float((s * c)[s >= cut].sum() / c[s >= cut].sum())
    half = 0.5 * (hi - lo)
    unary = np.array([0.0 if e['confidence'] == 0 else e['confidence'] * float(np.clip((e['score'] - cut) / half, -1, 1)) for e in edges])
    links = [[] for _ in edges]
    for i, j in pairs:
        links[i].append((j, 1.0))
        links[j].append((i, 1.0))
    for i, j in apart:
        links[i].append((j, -1.0))
        links[j].append((i, -1.0))
    label = np.sign(unary)
    field = unary.copy()
    for _ in range(100):
        field = unary + LINK_PULL_PX * np.array([sum(sign * label[j] for j, sign in ls) for ls in links])
        new = np.where(np.abs(field) > 1e-6, np.sign(field), 0.0)
        if np.array_equal(new, label):
            break
        label = new
    for e, l, f in zip(edges, label, field):
        e['kind'] = 'unknown' if l == 0 or abs(f) < UNKNOWN_FIELD_PX else ('vein' if l > 0 else 'artery')
        e['veinField'] = float(f)
    agree = [(i, j) for i, j in pairs if label[i] == label[j]]
    tree = components(len(edges), agree)
    for e, t in zip(edges, tree):
        e['tree'] = t
    own = np.array([np.sign(u) == l for u, l in zip(unary, label) if u != 0])
    w_own = np.array([e['confidence'] for e, u in zip(edges, unary) if u != 0])
    same_kind_crossings = sum(1 for i, j in apart if label[i] != 0 and label[i] == label[j])
    return dict(cut=round(cut, 3), arteryScore=round(lo, 3), veinScore=round(hi, 3),
                ownScoreAgreement=round(float((own * w_own).sum() / w_own.sum()), 3),
                crossings=len(apart), sameKindCrossings=same_kind_crossings,
                linksOverruled=sum(1 for i, j in pairs if label[i] * label[j] < 0))


def mask_widths(edges, mask):
    """Replace each point's width with the mask's own width across the centreline: the run of
    mask containing the point, integrated along the normal at sub-pixel steps (the distance
    transform reads ~1.5 px narrow on thin vessels, where the skeleton is off-centre)."""
    m = mask.astype(np.float32)
    offsets = np.arange(-WIDTH_SCAN_PX, WIDTH_SCAN_PX + 1e-6, WIDTH_SCAN_STEP_PX)
    centre = len(offsets) // 2
    for e in edges:
        pts = e['pts']
        tangent = np.gradient(pts, axis=0) if len(pts) > 1 else np.array([[1.0, 0.0]])
        tangent /= np.maximum(np.linalg.norm(tangent, axis=1, keepdims=True), 1e-9)
        normal = np.c_[-tangent[:, 1], tangent[:, 0]]
        x = pts[:, 0:1] + offsets[None, :] * normal[:, 0:1]
        y = pts[:, 1:2] + offsets[None, :] * normal[:, 1:2]
        profile = bilinear_mask(m, x, y)
        inside = profile > 0.5
        # The run through the centre: cut at the first sample off the mask on either side.
        left = np.where(inside[:, :centre][:, ::-1].all(1), centre, np.argmin(inside[:, :centre][:, ::-1], axis=1))
        right = np.where(inside[:, centre:].all(1), centre, np.argmin(inside[:, centre:], axis=1))
        idx = np.arange(len(offsets))[None, :]
        run = (idx >= centre - left[:, None] - 2 / WIDTH_SCAN_STEP_PX) & (idx < centre + right[:, None] + 2 / WIDTH_SCAN_STEP_PX)
        width = (profile * run).sum(1) * WIDTH_SCAN_STEP_PX
        e['widths'] = np.where(inside[:, centre], np.maximum(width, 1.0), e['widths'])


def bilinear_mask(m, x, y):
    x = np.clip(x, 0, m.shape[1] - 1.001)
    y = np.clip(y, 0, m.shape[0] - 1.001)
    x0, y0 = x.astype(np.int32), y.astype(np.int32)
    fx, fy = x - x0, y - y0
    return (m[y0, x0] * (1 - fx) + m[y0, x0 + 1] * fx) * (1 - fy) + (m[y0 + 1, x0] * (1 - fx) + m[y0 + 1, x0 + 1] * fx) * fy


def to_retina(edges, cam):
    """Add e['xyz'] (N, 3) retina points (mm) and e['w_mm'] per point: the width measured
    across the centreline on the ellipsoid, so the photo's own scale change is in it."""
    for e in edges:
        pts = e['pts']
        tangent = np.gradient(pts, axis=0) if len(pts) > 1 else np.array([[1.0, 0.0]])
        tangent /= np.maximum(np.linalg.norm(tangent, axis=1, keepdims=True), 1e-9)
        across = np.c_[-tangent[:, 1], tangent[:, 0]] * 0.5
        e['xyz'] = cam.retina_xyz(pts[:, 0], pts[:, 1])
        mm_per_px = np.linalg.norm(cam.retina_xyz(*(pts + across).T) - cam.retina_xyz(*(pts - across).T), axis=1)
        e['w_mm'] = e['widths'] * mm_per_px


def orient(nodes, edges, disc_px, disc_r_px):
    """Root the graph at the disc: shortest path along vessels (photo px) from the disc, a
    fragment the mask leaves unjoined entering at its point nearest the disc (at 3x the cost).
    Flips each edge so pts[0] is its end nearer the disc; returns per-node distance."""
    import heapq

    at = [[] for _ in nodes]
    for i, e in enumerate(edges):
        at[e['a']].append(i)
        at[e['b']].append(i)
    dist = [3.0 * max(math.hypot(x - disc_px[0], y - disc_px[1]) - disc_r_px, 0.0) for x, y in nodes]
    heap = [(d, n) for n, d in enumerate(dist)]
    heapq.heapify(heap)
    done = [False] * len(nodes)
    while heap:
        d, n = heapq.heappop(heap)
        if done[n]:
            continue
        done[n] = True
        for i in at[n]:
            e = edges[i]
            m = e['b'] if e['a'] == n else e['a']
            nd = d + length(e['pts'])
            if nd < dist[m]:
                dist[m] = nd
                heapq.heappush(heap, (nd, m))
    for e in edges:
        if dist[e['b']] < dist[e['a']]:
            e['a'], e['b'] = e['b'], e['a']
            for key in ('pts', 'widths', 'xyz', 'w_mm'):
                if key in e:
                    e[key] = e[key][::-1].copy()
    return dist


def arc_mm(e):
    return np.r_[0, np.cumsum(np.linalg.norm(np.diff(e['xyz'], axis=0), axis=1))]


def width_near(e, at_start, skip_mm=0.03, span_mm=0.2):
    """Median width (mm) over span_mm from one end, past the junction blob."""
    s = arc_mm(e)
    s = s if at_start else s[-1] - s
    sel = (s > skip_mm) & (s < skip_mm + span_mm)
    return float(np.median(e['w_mm'][sel] if sel.any() else e['w_mm']))


def murray_exponent(w0, w1, w2):
    """x with w0^x = w1^x + w2^x, or None when the widths admit none in [1, 8]."""
    f = lambda x: w1**x + w2**x - w0**x
    lo, hi = 1.0, 8.0
    if not (w0 > max(w1, w2)) or f(lo) < 0 or f(hi) > 0:
        return None
    for _ in range(50):
        mid = 0.5 * (lo + hi)
        lo, hi = (mid, hi) if f(mid) > 0 else (lo, mid)
    return 0.5 * (lo + hi)


def fork_stats(nodes, edges, kinds):
    """Per fork with one parent (edge arriving from the disc side) and two daughters: widths (mm,
    daughters larger first), the daughters' angles off the parent's line (deg), Murray exponent."""
    at = [[] for _ in nodes]
    for e in edges:
        if not e.get('bridge'):
            at[e['a']].append(e)
            at[e['b']].append(e)
    forks = []
    for node, kind in kinds.items():
        if kind != 'fork' or len(at[node]) != 3:
            continue
        parents = [e for e in at[node] if e['b'] == node]
        daughters = [e for e in at[node] if e['a'] == node]
        if len(parents) != 1 or len(daughters) != 2:
            continue
        p = parents[0]
        w0 = width_near(p, at_start=False)
        d = sorted(daughters, key=lambda e: -width_near(e, True))
        w1, w2 = width_near(d[0], True), width_near(d[1], True)
        along = -heading_from(p, node)
        angles = [math.degrees(math.acos(float(np.clip(np.dot(along, heading_from(e, node)), -1, 1)))) for e in d]
        h1, h2 = heading_from(d[0], node), heading_from(d[1], node)
        side = float(np.sign(along[0] * h2[1] - along[1] * h2[0]))
        forks.append(dict(node=node, w0=w0, w1=w1, w2=w2, angle1=angles[0], angle2=angles[1],
                          between=math.degrees(math.acos(float(np.clip(np.dot(h1, h2), -1, 1)))),
                          murray=murray_exponent(w0, w1, w2), parent=p, daughters=d, side=side,
                          kind=p.get('kind', 'unknown')))
    return forks


def curvature_mm(e, smooth_mm=0.15, step_mm=0.02):
    """Signed curvature (1/mm) along an edge, resampled every step_mm on its photo-plane
    centreline scaled to mm, smoothed over smooth_mm (the skeleton's pixel stairs)."""
    s = arc_mm(e)
    if s[-1] < 4 * smooth_mm:
        return np.zeros(0)
    t = np.arange(0, s[-1], step_mm)
    mm_per_px = s[-1] / max(length(e['pts']), 1e-9)
    x, y = np.interp(t, s, e['pts'][:, 0]) * mm_per_px, np.interp(t, s, e['pts'][:, 1]) * mm_per_px
    k = max(1, int(round(smooth_mm / step_mm)))
    kernel = np.exp(-0.5 * (np.arange(-3 * k, 3 * k + 1) / k) ** 2)
    kernel /= kernel.sum()
    if len(t) < len(kernel) + 4:
        return np.zeros(0)
    x, y = np.convolve(x, kernel, 'valid'), np.convolve(y, kernel, 'valid')
    dx, dy = np.gradient(x, step_mm), np.gradient(y, step_mm)
    ddx, ddy = np.gradient(dx, step_mm), np.gradient(dy, step_mm)
    return (dx * ddy - dy * ddx) / np.maximum((dx * dx + dy * dy) ** 1.5, 1e-9)


def resampled(e, step_mm, smooth_px=2.0):
    """The edge as a drawable vessel: centreline smoothed over smooth_px (the skeleton's pixel
    stairs), resampled every ~step_mm on the retina, ends kept."""
    pts = e['pts']
    if len(pts) > 3:
        k = np.exp(-0.5 * (np.arange(-6, 7) / smooth_px) ** 2)
        k /= k.sum()
        padded = np.pad(pts, ((6, 6), (0, 0)), mode='edge')
        pts = np.stack([np.convolve(padded[:, c], k, 'valid') for c in range(2)], -1)
        pts[0], pts[-1] = e['pts'][0], e['pts'][-1]
    s = arc_mm(e)
    n = max(2, int(math.ceil(s[-1] / step_mm)) + 1)
    t = np.linspace(0, s[-1], n)
    sel = lambda q: np.stack([np.interp(t, s, q[:, c]) for c in range(q.shape[1])], -1)
    # A junction's blob reads as width at the edge's ends: cap each end at the width just past it.
    w = np.interp(t, s, e['w_mm'])
    typical = float(np.median(w))
    for end in (t, t[-1] - t):
        beyond = (end > typical) & (end < typical + 0.1)
        if beyond.any():
            w = np.where(end <= typical, np.minimum(w, float(np.median(w[beyond]))), w)
    return t, sel(pts), w
