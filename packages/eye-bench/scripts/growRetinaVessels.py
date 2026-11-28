"""growRetinaVessels.py: the real retinal vessel tree, continued past the photograph to the ora.

Each real vessel the data limit cuts grows on, as itself, by space colonisation on the retina
ellipsoid: attractor points scattered over the unphotographed retina at the density target
(the real band's vessel density inside the limit, measured, thinning toward the ora), one set per
kind; every growing tip steps toward the attractors nearest to it, keeping its heading (inertia)
and its curvature at the cut, plus a small curvature walk; attractors it reaches are used up. So
territory is shared out between the cut vessels, daughters head out into empty retina, an artery
keeps clear of arteries (and a vein of veins) while the two kinds cross freely, and the temporal
raphe is kept (attractors there belong to one arcade). Widths start at the measured width at
the cut and split at each fork by Murray's law (literature exponent) with the real forks'
asymmetry; a cut vessel may spread into at most (width / LEAF_MM)^3 leaves, so thin ones stay twigs. No growth enters the photo or
the avascular rim; every end tapers and fades. Seeded. Called by buildRetinaMap.py (`build`).
"""
import math

import numpy as np
from scipy import ndimage as ndi
from scipy.spatial import cKDTree

import retinaVesselGraph as graph
import retinaVesselLook as look
from retinaMapGeometry import (EDGE_PSI_DEG, ORA_PSI_DEG, RETINA_CENTRE_Z, RETINA_SEMI_AXIS_EQ, RETINA_SEMI_AXIS_Z, ellipsoid_radius,
                               map_coords, map_of_xyz, onto_ellipsoid, polar_of, push_pull, retina_point, surface_normal)

# --- the real graph ---
# Drawn vessels are resampled every STEP_MM; widths read from the mask (retinaVesselGraph).
STEP_MM = 0.02
# Nodes this close to the disc centre (in disc radii) are inside it: vessels are not joined there.
DISC_INSIDE = 0.9
# The look is measured where the photo is at full weight, away from the disc's bright rim.
LOOK_EXCLUDE_DISC_RADII = 1.3
# A vessel's free end this close to the limit (deg) runs off the photo (the frame's straight crops).
CUT_NEAR_DEG = 1.0
# An exit arrives from at least this deep inside (deg, EXIT_HEADING_MM back) and heads outward:
# its heading's share along increasing psi is above EXIT_OUTWARD.
EXIT_DEPTH_DEG, EXIT_OUTWARD = 0.4, 0.25
# A real vessel's heading, curvature and width at the cut are read over these lengths inside it.
EXIT_HEADING_MM, EXIT_CURVATURE_MM, EXIT_WIDTH_MM = 0.3, 1.0, 0.3

# --- growth ---
STEP_GROW_MM = 0.05
# Attractors: per mm^2, ATTRACTOR_GAIN * (density target)^2 (a net of spacing s holds ~1/s mm of
# vessel per mm^2 [geometry], tuned so the grown band matches the real one; see the sidecar),
# none within ATTRACTOR_GUARD_DEG of the photo; a tip sees one within INFLUENCE_SPACINGS of the
# local attractor spacing (so sparse periphery still draws vessels out to the ora) and uses it up
# at KILL_MM.
ATTRACTOR_GAIN = 0.33
ATTRACTOR_GUARD_DEG = 0.4
INFLUENCE_SPACINGS, KILL_MM = 2.0, 0.12
# Heading = INERTIA x previous + pull to the attractors + OUTWARD x away from the back pole.
INERTIA, OUTWARD = 4.5, 0.3
# A branch leaves its vessel at least this far off its heading (deg), or it is not a branch; no
# fork within BRANCH_SPACING_MM of another (the real forks are ~0.6 mm apart), and a side twig
# shorter than PRUNE_MM is dropped (colonisation's one-attractor stubs). A tip whose attractors
# spread over SPLIT_DEG across its heading forks in two.
MIN_BRANCH_DEG = 20.0
SPLIT_DEG = 50.0
BRANCH_SPACING_MM, PRUNE_MM = 0.4, 0.3
# Wider vessels claim territory first: an attractor goes to the node nearest by distance over
# (root width / CLAIM_WIDTH_MM)^CLAIM_EXPONENT, so trunks fan out and twigs stay twigs.
CLAIM_WIDTH_MM, CLAIM_EXPONENT = 0.05, 0.5
# Curvature walk (Ornstein-Uhlenbeck, 1/mm RMS over CURVATURE_CORRELATION_MM, measured ~0.25 mm
# on the real centrelines); the cut vessel's own curvature fades out over CURVATURE_MEMORY_MM.
CURVATURE_RMS, CURVATURE_CORRELATION_MM, CURVATURE_MEMORY_MM = 0.4, 0.25, 1.0
# No grown stretch bends tighter than CURVATURE_MAX (1/mm; no curls where a tip runs out of
# attractors), and a vessel wider than STIFF_WIDTH_MM (mm) proportionally less: trunks sweep.
CURVATURE_MAX, STIFF_WIDTH_MM = 2.0, 0.05
# Same kind never crosses: no step lands this near another vessel of its kind (mm).
CLEAR_MM = 0.045
# The first stretch of a continuation runs on beside its own real stub unchecked.
STUB_GRACE_MM = 0.3
# A cut vessel cannot stop at the photo's edge: it runs on LEAD_WIDTHS of its width (clamped,
# mm) whether or not an attractor is left for it, then tapers if none is.
LEAD_WIDTHS, LEAD_RANGE_MM = 15.0, (0.6, 2.0)
# Literature: Murray's cube law; retinal junction exponents ~2.7-3 (e.g. Luo 2017 [unverified]).
MURRAY_EXPONENT = 3.0
# A fork's asymmetry is drawn from the FORK_SAMPLE real forks nearest its width; between forks
# a vessel narrows by the real median TAPER_PER_MM (d ln w / ds, 1/mm, measured).
FORK_SAMPLE, TAPER_PER_MM = 20, -0.017
# No grown vessel is finer than the finest the experts traced (mask width, 1st percentile, mm):
# what the photo cannot show is not drawn; ends still taper below it.
MIN_WIDTH_MM = 0.017
# The finest leaf (mm): a cut vessel of width w may spread into at most (w / LEAF_MM)^3 leaves.
LEAF_MM = 0.02
# Density target falls to PERIPHERY_DENSITY_SHARE of the real band at the avascular limit [chosen].
PERIPHERY_DENSITY_SHARE = 0.2
# Anatomy: retinal vessels stop short of the ora serrata; capillaries end ~1-1.5 mm before it
# (Hogan, Alvarado & Weddell 1971 [literature, unverified here]); AVASCULAR_MM of meridian arc,
# varied by +-AVASCULAR_WANDER_MM round the eye.
AVASCULAR_MM, AVASCULAR_WANDER_MM = 1.25, 0.25
# Grown centrelines are smoothed over this many nodes (the step-by-step zigzag of colonisation).
SMOOTH_NODES = 3.0
# Every end tapers to TAPER_FLOOR of its width and its blood fades to none over TAPER_MM.
TAPER_MM, TAPER_FLOOR = 0.45, 0.3
# A daughter's strength (contrast) is its vessel's times this log-normal spread.
STRENGTH_SPREAD = 0.1
MAX_ITERATIONS = 3000


def smooth(x, lo, hi):
    t = np.clip((x - lo) / (hi - lo), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


def tangent(v, n):
    return v - n * np.sum(v * n, axis=-1, keepdims=True)


def outward(p):
    """Unit tangents at points p (..., 3) toward increasing psi (away from the back pole)."""
    psi, phi = polar_of(p)
    return unit(tangent(retina_point(psi + 1e-3, phi) - p, surface_normal(p)))


def arc_mm(xyz):
    return np.r_[0, np.cumsum(np.linalg.norm(np.diff(xyz, axis=0), axis=1))]


def real_vessels(m, disc_px, disc_diameter_px):
    """The real graph as drawable vessels (see retinaVesselLook.rasterise) and its statistics."""
    r_disc = disc_diameter_px / 2
    nodes, edges = graph.prune(*graph.trace(m.vessel_mask))
    edges = graph.merge_crossings(nodes, edges)
    inside = [math.hypot(x - disc_px[0], y - disc_px[1]) < DISC_INSIDE * r_disc for x, y in nodes]
    pairs, apart, kinds = graph.junction_links(len(nodes), edges, inside)
    graph.edge_colour(edges, m.photo_flat, m.vessel_mask, m.fov)
    classes = graph.classify(edges, pairs, apart)
    graph.mask_widths(edges, m.vessel_mask)
    graph.to_retina(edges, m.cam)
    graph.orient(nodes, edges, disc_px, r_disc)
    forks = graph.fork_stats(nodes, edges, kinds)
    for e in edges:
        if e.get('bridge'):
            # The shared stretch of a crossing: drawn as the wider vessel through it.
            touching = [f for f in edges if f is not e and not f.get('bridge') and {f['a'], f['b']} & {e['a'], e['b']}]
            e['kind'] = max(touching, key=lambda f: float(np.median(f['w_mm']))).get('kind', 'unknown') if touching else 'unknown'
    degree = graph.degrees(len(nodes), edges)
    vessels = []
    for i, e in enumerate(edges):
        _, pts, w = graph.resampled(e, STEP_MM)
        vessels.append(dict(xyz=m.cam.retina_xyz(pts[:, 0], pts[:, 1]), w_mm=w, kind=e['kind'], id=-(i + 1),
                            tree=e['tree'], vein_field=e.get('veinField', 0.0), bridge=bool(e.get('bridge')),
                            free_ends=(degree[e['a']] == 1, degree[e['b']] == 1)))
    return vessels, edges, forks, classes, kinds


def look_window(m):
    ys, xs = np.nonzero(m.cover)
    return int(xs.min()) - 8, int(ys.min()) - 8, int(xs.max()) + 9, int(ys.max()) + 9


def fit_look(m, vessels):
    """Profile table and per-vessel strengths from the photographed region; the re-render of the
    real graph over the vessel-free photo there and its error, the model-vs-photo check."""
    x0, y0, x1, y1 = window = look_window(m)
    sl = (slice(y0, y1), slice(x0, x1))
    rgb, vm, weight = m.rgb[sl], m.vessel_map[sl], m.weight[sl]
    clean = m.cover[sl] & ~ndi.binary_dilation(vm > 0.02, iterations=3)
    background = push_pull(rgb * clean[..., None], clean.astype(np.float32))
    gy, gx = np.mgrid[y0:y1, x0:x1]
    use = (weight > 0.999) & (np.hypot(gx - m.dx, gy - m.dy) > LOOK_EXCLUDE_DISC_RADII * m.disc_r_px)
    table = look.measure(vessels, m.size, window, rgb, background, use)
    # Held out: the table from one half of the vessels (by map x), tested on the other half.
    xs = np.array([np.median(map_of_xyz(v['xyz'], m.size)[0]) for v in vessels])
    held = []
    for half in (xs < np.median(xs), xs >= np.median(xs)):
        part = look.measure([v for v, h in zip(vessels, half) if h], m.size, window, rgb, background, use)
        t, cover = look.rasterise([v for v, h in zip(vessels, half) if not h], m.size, part, window)
        held.append(errors(rgb, background * t, background, use & (vm > 0.5) & (cover > 0.5)))
    look.fit_strengths(vessels, m.size, window, rgb, background, use, table)
    by_tree = {}
    for v in vessels:
        if v['strength_read']:
            by_tree.setdefault(v['tree'], []).append(v['strength'])
    for v in vessels:
        if not v['strength_read'] and v['tree'] in by_tree:
            v['strength'] = np.median(by_tree[v['tree']], axis=0)
    transmit, _ = look.rasterise(vessels, m.size, table, window)
    render = background * transmit
    check = errors(rgb, render, background, use & (vm > 0.5))
    noise = rgb[use & (vm < 0.01)] - background[use & (vm < 0.01)]
    check['backgroundNoiseRms'] = np.round(np.sqrt((noise**2).mean(0)), 5).tolist()
    return table, dict(window=window, photo=rgb, render=render, background=background, use=use,
                       check=check, heldOut=[h['vesselContrastExplained'] for h in held])


def errors(photo, render, background, sel):
    d = render[sel] - photo[sel]
    c = photo[sel] - background[sel]
    return dict(pixels=int(sel.sum()), rmsLinear=np.round(np.sqrt((d**2).mean(0)), 5).tolist(),
                rmsRelative=np.round(np.sqrt((d**2).mean(0)) / photo[sel].mean(0), 4).tolist(),
                vesselContrastRms=np.round(np.sqrt((c**2).mean(0)), 5).tolist(),
                vesselContrastExplained=np.round(1 - (d**2).mean(0) / (c**2).mean(0), 4).tolist())


def density_band(m, vessels, limit):
    """Vessel length per area (mm/mm^2) in the real band 6 to 2.5 deg inside the data limit."""
    return length_density(m.size, vessels, lambda psi, phi: (psi > limit(phi) - math.radians(6)) & (psi < limit(phi) - math.radians(2.5)))


def length_density(size, vessels, region):
    """Vessel length per area (mm/mm^2) over the retina where region(psi, phi) holds."""
    psi, phi = map_coords(size)
    band = region(psi, phi)
    # A texel's area on the ellipsoid ~ (radial mm per texel) * (tangential mm per texel).
    rho = ellipsoid_radius(psi)
    dpsi = math.radians(EDGE_PSI_DEG) / (size / 2)
    area = float((band * rho * dpsi * rho * np.sin(psi) / np.maximum(psi, 1e-6) * dpsi).sum())
    total = 0.0
    for v in vessels:
        p, f = polar_of(v['xyz'])
        inside = region(p, f)
        seg = np.r_[np.linalg.norm(np.diff(v['xyz'], axis=0), axis=1), 0]
        total += float((seg * inside).sum())
    return total / max(area, 1e-9)


def exits(vessels, limit):
    """Where real vessels leave the photo: per exit, the vessel, the index of its last inside
    point and the direction along it (+1 toward higher index). A vessel crossing the limit
    leaves there; one with a free end within CUT_NEAR_DEG of it (the experts' mask stops short of
    the frame's straight crops) leaves at that end. Either way it must arrive from inside (see
    EXIT_DEPTH_DEG) and head outward (EXIT_OUTWARD): the skeleton's spurs along the frame's edge
    are neither."""
    found = []
    for v in vessels:
        if v['bridge'] or len(v['xyz']) < 4:
            continue
        psi, phi = polar_of(v['xyz'])
        depth = limit(phi) - psi
        inside = depth > 0
        candidates = [(i, +1) for i in range(len(inside) - 1) if inside[i] and not inside[i + 1]]
        candidates += [(i + 1, -1) for i in range(len(inside) - 1) if not inside[i] and inside[i + 1]]
        if inside.all():
            near = depth < math.radians(CUT_NEAR_DEG)
            if near[-1] and v['free_ends'][1]:
                candidates.append((len(psi) - 1, +1))
            if near[0] and v['free_ends'][0]:
                candidates.append((0, -1))
        s = arc_mm(v['xyz'])
        for i, step in candidates:
            back = int(np.argmin(np.abs(s - (s[i] - step * EXIT_HEADING_MM))))
            heading = unit(v['xyz'][i] - v['xyz'][back])
            if depth[back] > math.radians(EXIT_DEPTH_DEG) and float(np.dot(heading, outward(v['xyz'][i]))) > EXIT_OUTWARD:
                found.append((v, i, step))
    return found


def exit_seed(v, i, step, kind_of):
    """The start of real vessel v's continuation from point i in direction step (see EXIT_*)."""
    xyz = v['xyz'] if step > 0 else v['xyz'][::-1]
    w = v['w_mm'] if step > 0 else v['w_mm'][::-1]
    j = i if step > 0 else len(xyz) - 1 - i
    s = arc_mm(xyz[: j + 1])
    s = s[-1] - s
    p = xyz[j]
    n = surface_normal(p)
    back = lambda d: xyz[int(np.argmin(np.abs(s - d)))]
    t = unit(tangent(p - back(EXIT_HEADING_MM), n))
    h0 = unit(tangent(back(0.5 * EXIT_CURVATURE_MM) - back(EXIT_CURVATURE_MM), n))
    h1 = unit(tangent(p - back(0.5 * EXIT_CURVATURE_MM), n))
    if not np.isfinite(t).all() or np.linalg.norm(t) < 0.5:
        t = outward(p)
    turn = math.atan2(float(np.dot(np.cross(h0, h1), n)), float(np.dot(h0, h1)))
    reach = min(EXIT_CURVATURE_MM, float(s[0]))
    width = float(np.median(w[: j + 1][s <= EXIT_WIDTH_MM]))
    return dict(p=p, t=t, w=width, kind=kind_of(v), strength=np.asarray(v.get('strength', np.ones(3))),
                kappa0=turn / max(0.5 * reach, 0.05), real_id=v['id'], certain=v['kind'] != 'unknown',
                hem=1.0 if p[1] >= 0 else -1.0)


def taper(v):
    """Every end tapers to TAPER_FLOOR of its width and fades out over TAPER_MM."""
    s = arc_mm(v['xyz'])
    to_end = s[-1] - s
    reach = smooth(to_end, 0.0, TAPER_MM)
    v['w_mm'] = v['w_mm'] * (TAPER_FLOOR + (1 - TAPER_FLOOR) * reach)
    v['fade'] = v['fade'] * reach




def ring_area_mm2(psi_lo, psi_hi):
    """Ellipsoid area between two polar angles (mm^2), by rings."""
    psi = np.linspace(psi_lo, psi_hi, 400)
    rho = ellipsoid_radius(psi)
    return float(np.trapezoid(2 * math.pi * rho * rho * np.sin(psi), psi))


def scatter(rng, limit, stop, target, psi_lo, psi_hi):
    """Attractors: positions (M, 3), kind index (M; artery 0, vein 1, equal shares), arcade
    (+1 above, -1 below the temporal raphe, 0 elsewhere) and reach (mm), at ATTRACTOR_GAIN *
    target^2 per mm^2."""
    peak = ATTRACTOR_GAIN * target(psi_lo) ** 2
    count = rng.poisson(peak * ring_area_mm2(psi_lo, psi_hi))
    # Area-uniform polar angles by inverting the ring area, then thinned to the target.
    grid = np.linspace(psi_lo, psi_hi, 2000)
    cdf = np.r_[0, np.cumsum(ellipsoid_radius(grid[1:]) ** 2 * np.sin(grid[1:]) * np.diff(grid))]
    psi = np.interp(rng.random(count) * cdf[-1], cdf, grid)
    phi = rng.uniform(-math.pi, math.pi, count)
    keep = (psi > limit(phi) + math.radians(ATTRACTOR_GUARD_DEG)) & (psi < stop(phi))
    keep &= rng.random(count) < np.array([target(p) ** 2 for p in psi]) * ATTRACTOR_GAIN / peak
    psi, phi = psi[keep], phi[keep]
    pos = retina_point(psi, phi)
    arcade = np.where(pos[:, 0] < 0, np.sign(pos[:, 1]), 0.0)
    reach = INFLUENCE_SPACINGS / (math.sqrt(ATTRACTOR_GAIN) * np.array([target(p) for p in psi]))
    return pos, rng.integers(0, 2, len(psi)), arcade, reach


def colonise(seeds, rng, limit, stop, attractors, blockers, forks):
    """Grow every seed by space colonisation (module doc). Returns the node arrays (dict)."""
    a_pos, a_kind, a_arc, a_reach = attractors
    alive = np.ones(len(a_pos), bool)
    fork_w = np.log([f['w0'] for f in forks])
    fork_a1, fork_a2 = np.array([f['angle1'] for f in forks]), np.array([f['angle2'] for f in forks])
    fork_asym = np.array([f['w2'] / max(f['w1'], 1e-9) for f in forks])
    cap = 400_000
    # est: a node's width as growth goes (the fork draws); vessels_of sets the drawn widths.
    pos, head, est = np.zeros((cap, 3)), np.zeros((cap, 3)), np.zeros(cap)
    parent, root, kind = np.full(cap, -1), np.zeros(cap, int), np.zeros(cap, int)
    kids, first_kid = np.zeros(cap, int), np.full(cap, -1)
    kappa, from_root, arc = np.zeros(cap), np.zeros(cap), np.zeros(cap)
    n = len(seeds)
    for i, s in enumerate(seeds):
        pos[i], head[i], root[i], kind[i], arc[i] = s['p'], s['t'], i, look.KINDS.index(s['kind']), s['hem'] if s['p'][0] < 0 else 0.0
        est[i] = s['w']
    tip_cap = np.array([max(1.0, (s['w'] / LEAF_MM) ** MURRAY_EXPONENT) for s in seeds])
    tips = np.ones(len(seeds))
    bend0 = np.clip([s['kappa0'] for s in seeds], -0.5 * CURVATURE_MAX, 0.5 * CURVATURE_MAX)
    claim = np.array([(s['w'] / CLAIM_WIDTH_MM) ** CLAIM_EXPONENT for s in seeds])
    lead = np.clip([LEAD_WIDTHS * s['w'] for s in seeds], *LEAD_RANGE_MM)
    forks_at = []
    blocker_trees = {k: cKDTree(b) for k, b in blockers.items() if len(b)}
    decay = STEP_GROW_MM / CURVATURE_CORRELATION_MM
    for _ in range(MAX_ITERATIONS):
        grown = []
        for k in (0, 1):
            open_nodes = np.flatnonzero((kind[:n] == k) & (kids[:n] < 2))
            att = np.flatnonzero(alive & (a_kind == k))
            if not len(open_nodes):
                continue
            if not len(att):
                att = np.zeros(0, int)
            d, j = cKDTree(pos[open_nodes]).query(a_pos[att].reshape(-1, 3), k=8, distance_upper_bound=float(a_reach.max()))
            d, j = d.reshape(-1, 8), j.reshape(-1, 8)
            d[d > a_reach[att, None]] = np.inf
            cand = open_nodes[np.minimum(j, len(open_nodes) - 1)]
            ok = np.isfinite(d) & ((a_arc[att, None] == 0) | (arc[cand] == 0) | (a_arc[att, None] == arc[cand]))
            ok &= (kids[cand] == 0) | (tips[root[cand]] < tip_cap[root[cand]])
            if forks_at:
                ok &= (kids[cand] == 0) | (cKDTree(np.array(forks_at)).query(pos[cand])[0] > BRANCH_SPACING_MM)
            score = np.where(ok, d / claim[root[cand]], np.inf)
            best = np.argmin(score, axis=1)
            owner = np.where(np.isfinite(score[np.arange(len(att)), best]), cand[np.arange(len(att)), best], -1)
            has = owner >= 0
            nodes, inv = np.unique(owner[has], return_inverse=True)
            towards = unit(a_pos[att[has]] - pos[owner[has]])
            groups = np.split(np.argsort(inv, kind='stable'), np.cumsum(np.bincount(inv, minlength=len(nodes)))[:-1])
            # Leads still short of their length grow on their heading alone.
            leading = open_nodes[(kids[open_nodes] == 0) & (from_root[open_nodes] < lead[root[open_nodes]])]
            leading = np.setdiff1d(leading, nodes)
            nodes = np.r_[nodes, leading]
            groups += [np.zeros(0, int)] * len(leading)
            same = cKDTree(pos[:n][kind[:n] == k])
            same_ids = np.flatnonzero(kind[:n] == k)
            fork_tree = cKDTree(np.array(forks_at)) if forks_at else None

            def aim(node, pl):
                pl = unit(tangent(pl, surface_normal(pos[node]))) if np.any(pl) else 0.0 * pl
                return unit(INERTIA * head[node] + pl + OUTWARD * outward(pos[node]))

            def turned(node, deg):
                """The node's heading turned by deg about the surface normal."""
                a = math.radians(deg)
                return head[node] * math.cos(a) + np.cross(surface_normal(pos[node]), head[node]) * math.sin(a)

            def real_fork(node):
                """A real fork of about this node's width: its (larger, smaller) daughter angles
                off the parent's line (deg), width ratio smaller / larger, and the larger's width."""
                f = int(rng.choice(np.argsort(np.abs(fork_w - math.log(est[node])))[:FORK_SAMPLE]))
                return fork_a1[f], fork_a2[f], fork_asym[f], est[node] / (1 + fork_asym[f] ** MURRAY_EXPONENT) ** (1 / MURRAY_EXPONENT)

            def step(node, t, branching, width):
                p = pos[node]
                nrm = surface_normal(p)
                if branching and kids[node] == 1:
                    if math.degrees(math.acos(float(np.clip(np.dot(t, head[first_kid[node]]), -1, 1)))) < MIN_BRANCH_DEG:
                        return None
                kap = 0.0 if branching else kappa[node] * (1 - decay) + CURVATURE_RMS * math.sqrt(2 * decay) * rng.normal()
                bend = kap + (0.0 if branching else bend0[root[node]] * math.exp(-from_root[node] / CURVATURE_MEMORY_MM))
                angle = bend * STEP_GROW_MM
                t = t * math.cos(angle) + np.cross(nrm, t) * math.sin(angle)
                if not branching:
                    # The whole turn (attractor pull and walk) is held to the width's curvature cap.
                    cap = CURVATURE_MAX * min(1.0, STIFF_WIDTH_MM / est[node]) * STEP_GROW_MM
                    turn = math.atan2(float(np.dot(np.cross(head[node], t), nrm)), float(np.dot(head[node], t)))
                    if abs(turn) > cap:
                        t = turned(node, math.degrees(math.copysign(cap, turn)))
                q = onto_ellipsoid(p + STEP_GROW_MM * t)
                psi, phi = polar_of(q)
                # Never into the photo; a cut just inside its edge may only head out.
                if psi < min(limit(phi), polar_of(p)[0]) or psi > stop(phi) or (q[0] < 0 and arc[node] != 0 and q[1] * arc[node] < 0):
                    return None
                if not clear(q, node, same, same_ids, parent, first_kid, kids, n, blocker_trees.get(k), from_root[node]):
                    return None
                return node, q, unit(tangent(t, surface_normal(q))), kap, width

            for node, group in zip(nodes, groups):
                dirs = towards[group]
                nrm = surface_normal(pos[node])
                side = np.einsum('ij,ij->i', np.cross(head[node], dirs), np.broadcast_to(nrm, dirs.shape))
                ang = np.degrees(np.arctan2(side, dirs @ head[node]))
                if kids[node] == 1:
                    # A side branch off the vessel's flank leaves at the smaller daughter's angle.
                    a1, a2, ratio, w1 = real_fork(node)
                    g = step(node, turned(node, math.copysign(a2, ang.mean())), True, ratio * w1)
                    grown += [g] if g else []
                    continue
                # A tip whose attractors lie on both sides, spread wide, forks into two, each
                # daughter turned off the parent's line to its own side.
                can_fork = tips[root[node]] < tip_cap[root[node]] and (fork_tree is None or fork_tree.query(pos[node])[0] > BRANCH_SPACING_MM)
                if can_fork and len(group) >= 2 and ang.max() > 0 > ang.min() and ang.max() - ang.min() > SPLIT_DEG:
                    a1, a2, ratio, w1 = real_fork(node)
                    major = 1.0 if (ang > 0).sum() >= (ang <= 0).sum() else -1.0
                    pair = [step(node, turned(node, major * a1), True, w1), step(node, turned(node, -major * a2), True, ratio * w1)]
                    grown += [g for g in pair if g]
                    continue
                g = step(node, aim(node, dirs.sum(0)), False, est[node])
                grown += [g] if g else []
        if not grown:
            break
        for node, q, t, kap, width in grown:
            if n >= cap:
                break
            pos[n], head[n], parent[n], root[n], kind[n], arc[n], est[n] = q, t, node, root[node], kind[node], arc[node], width
            kappa[n] = kap
            from_root[n] = from_root[node] + STEP_GROW_MM
            if kids[node] == 0:
                first_kid[node] = n
            else:
                tips[root[node]] += 1
                forks_at.append(pos[node].copy())
            kids[node] += 1
            n += 1
        fresh = cKDTree(np.array([g[1] for g in grown]))
        live = np.flatnonzero(alive)
        d, j = fresh.query(a_pos[live], distance_upper_bound=KILL_MM)
        hit = np.isfinite(d)
        hit &= a_kind[live] == np.array([kind[g[0]] for g in grown] + [-1])[np.minimum(j, len(grown))]
        alive[live[hit]] = False
    return dict(pos=pos[:n], parent=parent[:n], root=root[:n], kind=kind[:n], kids=kids[:n], n=n,
                attractors_left=int(alive.sum()), attractors=len(a_pos))


def clear(q, node, same, same_ids, parent, first_kid, kids, n, blocker, walked):
    """No other vessel of its kind within CLEAR_MM of q (its own neighbours aside), nor a real one
    once past its stub."""
    near = same.query_ball_point(q, CLEAR_MM)
    if near:
        own = {node, parent[node]}
        for c in (first_kid[node],):
            if c >= 0:
                own.add(c)
                own.update(np.flatnonzero(parent[:n] == c).tolist())
        if any(same_ids[i] not in own for i in near):
            return False
    if blocker is not None and walked > STUB_GRACE_MM and blocker.query_ball_point(q, CLEAR_MM):
        return False
    return True


def vessels_of(tree, seeds, rng, forks):
    """The colonised nodes as drawable vessels: widths from the cut down, each fork splitting by
    Murray's law with an asymmetry drawn from the real forks of a similar width (the daughter
    with more leaves beyond it the larger), each path following its larger daughter, every other
    daughter a vessel of its own."""
    n, parent, root = tree['n'], tree['parent'], tree['root']
    keep = prune(tree)
    parent = np.where(keep, parent, -1)
    kids = np.bincount(parent[parent >= 0], minlength=n)
    below = ((kids == 0) & keep).astype(float)
    for i in range(n - 1, -1, -1):
        if parent[i] >= 0:
            below[parent[i]] += below[i]
    children = [[] for _ in range(n)]
    for i in range(n):
        if parent[i] >= 0 and keep[i]:
            children[parent[i]].append(i)
    fork_w = np.log([f['w0'] for f in forks])
    fork_asym = np.array([f['w2'] / max(f['w1'], 1e-9) for f in forks])
    x = MURRAY_EXPONENT
    width = np.zeros(n)
    width[:len(seeds)] = [s['w'] for s in seeds]
    for i in range(n):
        kids_i = sorted(children[i], key=lambda c: -below[c])
        if len(kids_i) == 1:
            width[kids_i[0]] = max(width[i] * math.exp(TAPER_PER_MM * STEP_GROW_MM), MIN_WIDTH_MM)
        elif len(kids_i) >= 2:
            near = np.argsort(np.abs(fork_w - math.log(width[i])))[:FORK_SAMPLE]
            a = float(fork_asym[int(rng.choice(near))])
            w1 = width[i] / (1 + a**x) ** (1 / x)
            width[kids_i[0]], width[kids_i[1]] = max(w1, MIN_WIDTH_MM), max(a * w1, MIN_WIDTH_MM)
    tree['forks'] = grown_forks(tree['pos'], parent, children, width)
    out = []
    starts = [(i, None, seeds[i]['strength'], 0, seeds[i]['real_id']) for i in range(len(seeds))]
    while starts:
        start, branch_at, strength, generation, parent_id = starts.pop()
        path = [start] if branch_at is None else [branch_at, start]
        node = start
        while children[node]:
            kids = sorted(children[node], key=lambda c: -below[c])
            for other in kids[1:]:
                starts.append((other, node, strength * math.exp(STRENGTH_SPREAD * rng.normal()), generation + 1, len(out) + 1))
            node = kids[0]
            path.append(node)
        if len(path) < 2:
            continue
        w = width[path]
        if branch_at is not None:
            w[0] = w[1]
        xyz = smooth_path(tree['pos'][path])
        s = seeds[root[start]]
        v = dict(xyz=xyz, w_mm=w, kind=look.KINDS[tree['kind'][start]], id=len(out) + 1, parent=parent_id,
                 generation=generation, strength=np.asarray(strength), fade=np.ones(len(path)), certain=s['certain'],
                 seed=int(root[start]))
        taper(v)
        out.append(v)
    return out


def grown_forks(pos, parent, children, width, ahead=3):
    """Per grown fork: (parent width, larger and smaller daughter widths, their angles off the
    parent's heading in deg), headings read over `ahead` nodes, as fork_stats reads the real ones."""
    out = []
    for node, kids in enumerate(children):
        if len(kids) < 2 or parent[node] < 0:
            continue
        back = node
        for _ in range(ahead):
            back = parent[back] if parent[back] >= 0 else back
        along = unit(pos[node] - pos[back])
        angles = []
        for k in kids:
            tip = k
            for _ in range(ahead - 1):
                tip = children[tip][0] if children[tip] else tip
            angles.append(math.degrees(math.acos(float(np.clip(np.dot(along, unit(pos[tip] - pos[node])), -1, 1)))))
        order = np.argsort([-width[k] for k in kids])[:2]
        out.append((width[node], width[kids[order[0]]], width[kids[order[1]]], angles[order[0]], angles[order[1]]))
    return np.array(out)


def prune(tree):
    """Nodes kept: all but side twigs shorter than PRUNE_MM (a leaf's chain back to its fork)."""
    n, parent, kids = tree['n'], tree['parent'], tree['kids']
    keep = np.ones(n, bool)
    is_root = parent < 0
    for leaf in np.flatnonzero(kids == 0):
        chain, node = [leaf], parent[leaf]
        while node >= 0 and kids[node] == 1 and not is_root[node]:
            chain.append(node)
            node = parent[node]
        if node >= 0 and kids[node] >= 2 and len(chain) * STEP_GROW_MM < PRUNE_MM:
            keep[chain] = False
    return keep


def smooth_path(xyz):
    """Gaussian-smoothed centreline (first point kept), back on the ellipsoid."""
    if len(xyz) < 4:
        return xyz
    k = np.exp(-0.5 * (np.arange(-6, 7) / SMOOTH_NODES) ** 2)
    k /= k.sum()
    padded = np.pad(xyz, ((6, 6), (0, 0)), mode='reflect', reflect_type='odd')
    out = np.stack([np.convolve(padded[:, c], k, 'valid') for c in range(3)], -1)
    out[0] = xyz[0]
    return onto_ellipsoid(out)


def tortuosity(vessels, span_mm=1.0, min_w=0.0):
    """Median arc / chord over span_mm stretches of the vessels at least min_w wide."""
    ratios = []
    for v in vessels:
        s = arc_mm(v['xyz'])
        for a in np.arange(0, s[-1] - span_mm, span_mm):
            i, j = np.searchsorted(s, a), np.searchsorted(s, a + span_mm)
            if j < len(s) and float(np.median(v['w_mm'][i:j + 1])) >= min_w:
                ratios.append((s[j] - s[i]) / max(float(np.linalg.norm(v['xyz'][j] - v['xyz'][i])), 1e-9))
    return float(np.median(ratios)) if ratios else float('nan'), len(ratios)


def build(m, seed, disc_px, disc_diameter_px):
    """Everything the map needs from the vessels: the real graph, the look fitted on it, the grown
    continuation, and both drawn over the fill. Returns a dict (see buildRetinaMap.main)."""
    rng = np.random.default_rng(seed)
    vessels, edges, forks, classes, kinds = real_vessels(m, disc_px, disc_diameter_px)
    table, check = fit_look(m, vessels)
    az = np.r_[m.az, 2 * math.pi]
    lim = np.r_[m.psi_limit, m.psi_limit[0]]
    limit = lambda phi: np.interp(np.asarray(phi) % (2 * math.pi), az, lim)
    wander = [(k, rng.uniform(0, 2 * math.pi), rng.uniform(0.4, 1.0) / k) for k in (2, 3, 5, 7)]
    wander_norm = sum(a for _, _, a in wander)
    ora = math.radians(ORA_PSI_DEG)
    ora_rho = float(ellipsoid_radius(ora))
    stop = lambda phi: ora - (AVASCULAR_MM + AVASCULAR_WANDER_MM * sum(
        a * np.sin(k * np.asarray(phi) + c) for k, c, a in wander) / wander_norm) / ora_rho
    seam_density = density_band(m, vessels, limit)
    seam_psi, stop_psi = float(np.median(m.psi_limit)), ora - AVASCULAR_MM / ora_rho
    target = lambda psi: seam_density * (1 - (1 - PERIPHERY_DENSITY_SHARE) * float(smooth(psi, seam_psi, stop_psi)))

    # The real vessels are drawn inside the limit only; their continuations take over at the cut.
    drawn = []
    for v in vessels:
        psi, phi = polar_of(v['xyz'])
        inside = psi < limit(phi) + math.radians(0.05)
        if inside.all():
            drawn.append(v)
            continue
        runs = np.flatnonzero(np.diff(np.r_[0, inside.astype(int), 0]))
        for a, b in zip(runs[::2], runs[1::2]):
            if b - a >= 2:
                drawn.append(dict(v, xyz=v['xyz'][a:b], w_mm=v['w_mm'][a:b]))
    # A stretch that never gets EXIT_DEPTH_DEG inside is the skeleton running along the frame's
    # edge, where the photo shows nothing: left to the photo.
    drawn = [v for v in drawn if (limit(polar_of(v['xyz'])[1]) - polar_of(v['xyz'])[0]).max() > math.radians(EXIT_DEPTH_DEG)]

    def kind_of(v):
        if v['kind'] != 'unknown':
            return v['kind']
        return 'vein' if v['vein_field'] > 0 else 'artery' if v['vein_field'] < 0 else ('artery', 'vein')[int(rng.integers(2))]

    seeds = [exit_seed(v, i, step, kind_of) for v, i, step in exits(vessels, limit)]
    attractors = scatter(rng, limit, stop, target, float(m.psi_limit.min()), stop_psi + AVASCULAR_WANDER_MM / ora_rho)
    blockers = {k: np.concatenate([v['xyz'] for v in drawn if v['kind'] == look.KINDS[k]] or [np.zeros((0, 3))]) for k in (0, 1)}
    tree = colonise(seeds, rng, limit, stop, attractors, blockers, forks)
    grown = vessels_of(tree, seeds, rng, forks)
    transmit, cover = look.rasterise(drawn + grown, m.size, table)
    # Each kind's own G absorbance: the material's oxygenation share (retinaMaterial.py).
    absorbance = {k: -np.log(np.maximum(look.rasterise([v for v in drawn + grown if v['kind'] == k], m.size, table)[0][..., 1], 1e-4))
                  for k in ('artery', 'vein')}
    grown_band = length_density(m.size, grown, lambda psi, phi: (psi > limit(phi) + math.radians(1)) & (psi < limit(phi) + math.radians(4.5)))
    return dict(transmit=transmit, cover=cover, absorbance=absorbance, real=vessels, drawn=drawn, grown=grown, table=table, check=check,
                forks=forks, classes=classes, edges=edges, seeds=seeds, tree=tree, attractors=attractors,
                seam_density=seam_density, grown_band_density=grown_band, stop=stop, limit=limit, target=target,
                tortuosity=dict(real=tortuosity(vessels), grown=tortuosity(grown)))


def fork_summary(w0, w1, w2, a1, a2):
    """Medians per parent-width band: asymmetry, daughter angles, and the Murray exponent that
    makes the median predicted parent width match (searched 1..6)."""
    bands = []
    for lo, hi in ((0.02, 0.04), (0.04, 0.07), (0.07, 0.2)):
        sel = (w0 >= lo) & (w0 < hi)
        if sel.sum() < 5:
            continue
        xs = np.arange(1.0, 6.01, 0.05)
        fit = min(xs, key=lambda x: abs(float(np.median((w1[sel] ** x + w2[sel] ** x) ** (1 / x) / w0[sel])) - 1))
        bands.append(dict(parentWidthMm=[lo, hi], forks=int(sel.sum()), asymmetry=round(float(np.median(w2[sel] / w1[sel])), 2),
                          largerDaughterDeg=round(float(np.median(a1[sel])), 1), smallerDaughterDeg=round(float(np.median(a2[sel])), 1),
                          murrayExponentFit=round(float(fit), 2)))
    return bands


def summary(out, seed):
    """The sidecar's account of the vessels: generator, parameters, counts, checks."""
    real, grown, forks, tree = out['real'], out['grown'], out['forks'], out['tree']
    rf = np.array([(f['w0'], f['w1'], f['w2'], f['angle1'], f['angle2']) for f in forks])
    gf = tree['forks']
    length = lambda vs: round(sum(float(arc_mm(v['xyz'])[-1]) for v in vs), 1)
    stops = np.degrees([out['stop'](p) for p in np.linspace(-math.pi, math.pi, 360, endpoint=False)])
    return {
        'generator': 'growRetinaVessels.py (space colonisation from the real vessels the data limit cuts)',
        'seed': seed,
        'parameters': {k: v for k, v in globals().items() if k.isupper() and isinstance(v, (int, float))},
        'counts': {'realEdges': len(real), 'realLengthMm': length(real), 'cutVessels': len(out['seeds']),
                   'grownVessels': len(grown), 'grownLengthMm': length(grown), 'grownNodes': int(tree['n']),
                   'attractors': tree['attractors'], 'attractorsUnreached': tree['attractors_left'],
                   'grownByKind': {k: sum(v['kind'] == k for v in grown) for k in look.KINDS},
                   'grownFromUncertainKind': sum(not v['certain'] for v in grown)},
        'avascular': {'mmBeforeOra': AVASCULAR_MM, 'wanderMm': AVASCULAR_WANDER_MM,
                      'stopPsiDegMin': round(float(stops.min()), 2), 'stopPsiDegMax': round(float(stops.max()), 2),
                      'source': 'Hogan, Alvarado & Weddell 1971 (retinal capillaries end ~1-1.5 mm short of the ora) [literature, unverified here]'},
        'density': {'realBandMmPerMm2': round(out['seam_density'], 3), 'grownBandMmPerMm2': round(out['grown_band_density'], 3),
                    'note': 'vessel length per area: real 6 to 2.5 deg inside the limit, grown 1 to 4.5 deg outside it'},
        'tortuosity': {'note': 'median arc/chord over 1 mm stretches', 'real': round(out['tortuosity']['real'][0], 4),
                       'grown': round(out['tortuosity']['grown'][0], 4)},
        'forks': {'real': fork_summary(*rf.T) if len(rf) else [], 'grown': fork_summary(*gf.T) if len(gf) else [],
                  'murrayExponentUsed': MURRAY_EXPONENT,
                  'note': 'the mask widths (5 um pixels, ~4-25 px across) cannot resolve an exponent; the literature value is used'},
        'arteryVein': out['classes'],
        'look': {'check': out['check']['check'], 'heldOutVesselContrastExplained': out['check']['heldOut'],
                 'note': 'rgb error of the real graph re-rendered over the vessel-free photo, on the HRF mask pixels at full photo weight (disc excluded); heldOut: table from one half of the vessels, tested on the other'},
    }


def graph_json(out, size):
    """The vessel graph for reuse (3D vessels, depth): every drawn real stretch and every grown
    vessel as a centreline in (psi, phi) degrees on the map's ellipsoid, width in mm, kind, origin."""
    def entry(v, origin):
        psi, phi = polar_of(v['xyz'])
        e = {'origin': origin, 'kind': v['kind'], 'id': int(v['id']),
             'psiDeg': np.round(np.degrees(psi), 4).tolist(), 'phiDeg': np.round(np.degrees(phi), 4).tolist(),
             'widthMm': np.round(v['w_mm'], 4).tolist(), 'strength': np.round(np.asarray(v.get('strength', np.ones(3)), float), 3).tolist()}
        if origin == 'grown':
            e.update(parent=int(v['parent']), generation=int(v['generation']), kindCertain=bool(v['certain']),
                     fade=np.round(v['fade'], 3).tolist())
        else:
            e.update(tree=int(v['tree']))
        return e
    return {'note': 'retina vessel graph from buildRetinaMap.py; points every ~0.02 mm (real) / 0.05 mm (grown); '
                    'real ids are negative; a grown vessel whose parent is negative continues the real stretch with that id; '
                    'strength = contrast gain per R G B on the look table; fade = share of blood shown (ends taper)',
            'ellipsoid': {'centreMm': [0, 0, RETINA_CENTRE_Z], 'semiAxesMm': [RETINA_SEMI_AXIS_EQ, RETINA_SEMI_AXIS_EQ, RETINA_SEMI_AXIS_Z]},
            'lookTable': look.table_json(out['table']),
            'vessels': [entry(v, 'real') for v in out['drawn']] + [entry(v, 'grown') for v in out['grown']]}
