#!/usr/bin/env python3
"""growScleraVessels.py: the sclera map for the eye bench, grown, not painted.

Vessels grow as branching random walks on the globe (Murray's law at each fork, w^3 shared),
then are rasterised into a disc map: uv = 0.5 + 0.5 * (alpha / pi) * (cos phi, sin phi), alpha
the polar angle from +z about the globe centre, rows top to bottom, as eye/sclera.wesl reads it.
RGB: albedo, sRGB-encoded: the white times what the vessels let through, from blood's absorption
and each vessel's depth under scattering tissue. Alpha: the relief superficial vessels raise in
the surface, linear (encoding below; sclera.wesl decodes it). Seeded, so a run repeats.
numpy + Pillow only: python3 -I packages/eye-bench/scripts/growScleraVessels.py
"""
import argparse
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

REPO = Path(__file__).resolve().parents[3]
GLOBE_RADIUS_MM = 12.1
# The limbus seen from outside, and the ring short of it (about 1.4 mm on) where vessels end.
LIMBUS_ALPHA = math.radians(33.5)
STOP_ALPHA = math.radians(40.0)
# Points nearer than this to an older vessel may merge into it (anastomosis: the loops).
JOIN_MM = 0.06
CELL_MM = 0.25
W_MIN_MM = 0.018
SUPERSAMPLE = 3
# A vessel is a tube: more blood to look through at its axis. Nested ribbons (width fraction,
# share of the axis's path, a cylinder's chord) give it a core and softer flanks; the same
# profile rounds its bulge.
CROSS_SECTION = ((1.0, 0.6), (0.65, 0.85), (0.35, 1.0))
CALIBRE_SMOOTHING_NODES = 15

# Whole blood's absorption (1/mm, R G B), band-averaged from Prahl's haemoglobin extinction at
# 150 g/L (my reading, roughly: R 600-650, G 500-570, B 450-490 nm); arterial 98 % saturated,
# venous about 50 %, which absorbs red three times more: a darker, bluer red.
BLOOD_ARTERIAL = np.array([0.77, 19.9, 20.4], np.float32)
BLOOD_VENOUS = np.array([2.5, 20.0, 19.6], np.float32)
# Bashkatov 2009's sclera (research doc), log-interpolated to 620 / 540 / 460 nm, 1/cm; mirrored
# in eye/light.wesl, which takes its terminator from the same numbers (parity test).
SCLERA_REDUCED_SCATTERING = (52.1, 63.6, 84.5)
SCLERA_ABSORPTION = (0.35, 0.81, 2.23)
# A buried absorber's point spread has a FWHM about its depth: sigma = depth / 2.355.
PSF_SIGMA_PER_DEPTH = 0.42
# Each stretch of vessel is drawn at these depths (mm), shared between the two nearest, so a
# vessel that dives fades from one to the next; the shallow ones supersampled.
DEPTH_LEVELS_MM = (0.03, 0.07, 0.12, 0.18, 0.26, 0.36, 0.48, 0.64, 0.84)
SUPERSAMPLED_BELOW_MM = 0.08
# No vessel stops short. A free end tapers, width and blood falling to nothing over TAPER_MM; one
# that leaves the conjunctiva (at the limbal ring, or an episcleral end) dives, DIVE_DEPTH_MM
# deeper over its last DIVE_MM, blurring, paling and bluing as it goes, its blood gone by the end.
# A vessel that merges into another needs neither.
TAPER_MM = 0.5
DIVE_MM = 0.8
DIVE_DEPTH_MM = 0.4
# Light that crossed a vessel leaves the surface up to a diffusion length away, so blood tints
# the tissue round it: a weak tail of this fraction, blurred by half a diffusion length.
HALO_FRACTION = 0.06
HALO_SIGMA_PER_DIFFUSION = 0.5
# Superficial vessels lift the conjunctiva, a vessel at the surface by a fifth of its width (a
# third set the highlight's glints apart in lines), less the deeper it lies, none from
# BULGE_DEPTH_MM down. The epithelium and tear film over it spread the bulge over
# FILM_LEVELLING_MM, about the epithelium's thickness.
BULGE_PER_WIDTH = 0.2
BULGE_DEPTH_MM = 0.15
FILM_LEVELLING_MM = 0.04
# The limbal plexus: hair-fine superficial vessels (venules are 4 to 24 um, research doc) over
# the last ~1.4 mm before the cornea, mostly radial and close-set, denser above and below, with
# irregular gaps; each turns back in a hairpin at the limbus instead of crossing it, and a fine
# net runs round between them. Counts all round; angles are polar about the globe centre.
PLEXUS_RADIALS = 900
PLEXUS_NET = 260
PLEXUS_SHORT = 0.25
PLEXUS_STEP_MM = 0.02
PLEXUS_WIGGLE = 9.0
PLEXUS_KINK = 33.0
# The plexus is fed from the conjunctiva: a vessel that ends within FEED_ALPHA of the stop ring
# runs on into it from FEED_BACK_MM before its end (where it still shows in full), and stretches
# along the ring (the marginal arcades) send loops in, BRANCH_PER_MM of them.
FEED_ALPHA = math.radians(3.0)
FEED_BACK_MM = 0.5
BRANCH_PER_MM = 5.0
PLEXUS_WIDTH_MM = (0.008, 0.025)
PLEXUS_DEPTH_MM = (0.01, 0.05)
PLEXUS_STRENGTH = (0.45, 0.95)
PLEXUS_VENOUS = 0.3
PLEXUS_START_ALPHA = (math.radians(37.0), math.radians(43.0))
PLEXUS_LOOP_ALPHA = (math.radians(33.4), math.radians(34.6))
PLEXUS_NET_ALPHA = (math.radians(34.8), math.radians(41.0))
PLEXUS_LOOP_RADIUS_MM = (0.035, 0.08)
PLEXUS_RETURN_MM = (0.15, 0.7)
PLEXUS_NET_MM = (0.3, 1.0)
# Encoding: height = alpha * HEIGHT_RANGE_MM, mirrored in eye/sclera.wesl (parity test).
HEIGHT_RANGE_MM = 0.03
# No relief this near the limbus, so the cornea's flat limbus band meets the sclera unseen.
RELIEF_FADE_ALPHA = (math.radians(35.5), math.radians(37.5))


def unit(v):
    return v / np.linalg.norm(v)


def direction(alpha, phi):
    return np.array([math.sin(alpha) * math.cos(phi), math.sin(alpha) * math.sin(phi), math.cos(alpha)])


def polar(p):
    return math.atan2(math.hypot(p[0], p[1]), p[2]), math.atan2(p[1], p[0])


def to_pixel(p, size):
    alpha, phi = polar(p)
    rho = 0.5 * alpha / math.pi
    return ((0.5 + rho * math.cos(phi)) * size, (0.5 + rho * math.sin(phi)) * size)


class Field:
    """Every vessel's points in a grid of CELL_MM cells, for merging walks into older vessels."""

    def __init__(self):
        self.cells = {}

    def key(self, p):
        return tuple(np.floor(p * GLOBE_RADIUS_MM / CELL_MM).astype(int))

    def add(self, p, width, vessel):
        self.cells.setdefault(self.key(p), []).append((p, width, vessel))

    def near(self, p, width, family):
        """A point of another vessel close enough to merge into, or None."""
        kx, ky, kz = self.key(p)
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for dz in (-1, 0, 1):
                    for q, w, vessel in self.cells.get((kx + dx, ky + dy, kz + dz), ()):
                        if vessel in family:
                            continue
                        if np.linalg.norm(q - p) * GLOBE_RADIUS_MM < JOIN_MM + 0.5 * (w + width):
                            return q
        return None


def stop_ring(rng):
    """The stop ring wanders by a degree or two round the limbus."""
    terms = [(k, rng.uniform(0, 2 * math.pi), rng.uniform(0.3, 1.0) / k) for k in (2, 3, 5, 8, 13)]
    norm = sum(a for _, _, a in terms)
    return lambda phi: STOP_ALPHA + math.radians(1.8) * sum(a * math.sin(k * phi + s) for k, s, a in terms) / norm


def grow(rng, traits, field, seeds, kind, ring):
    """Walk every seed and the branches it spawns; return the vessels (see `vessel`). `traits`
    draws depth and blood apart from the walk's stream, so they leave the layout alone."""
    lines = []
    stack = [dict(seed, family=seed.get('family', frozenset())) for seed in seeds]
    vessel_id = 0
    ez = np.array([0.0, 0.0, 1.0])
    while stack:
        s = stack.pop()
        vessel_id += 1
        family = s['family'] | {vessel_id}
        p, t, w = s['p'], s['t'], s['w']
        depth = s['depth'] if 'depth' in s else traits.uniform(*kind['depth'])
        venous = s['venous'] if 'venous' in s else traits.random() < kind['venous']
        kappa, kink, calibre, walked, arcade = 0.0, 0.0, 0.0, 0.0, s.get('arcade', 0.0)
        points, widths, calibres = [p], [w], [0.0]
        thin = min(1.0, W_MIN_MM / w * 2.0)
        ending = kind['free_end']
        while True:
            ds = 0.03 if w < 0.05 else 0.05
            # Curvature as an Ornstein-Uhlenbeck walk: thin vessels wiggle, trunks meander.
            sigma = kind['wiggle'] * (0.6 + 2.2 * thin)
            kappa += -kappa * 6.0 * ds + sigma * math.sqrt(ds) * rng.normal()
            # A fast second walk: the small kinks of a real vessel, sharper the thinner it is.
            kink += -kink * 14.0 * ds + (4.0 + 9.0 * thin) * math.sqrt(ds) * rng.normal()
            # Calibre is uneven along a vessel, by a fifth either way over a few tenths of a mm.
            calibre += -calibre * 5.0 * ds + 0.6 * math.sqrt(ds) * rng.normal()
            alpha, phi = polar(p)
            to_pole = ez - p * p[2]
            to_pole = to_pole / max(np.linalg.norm(to_pole), 1e-9)
            if arcade > 0:
                # Past the stop ring: run round the limbus, held near the ring.
                around = np.cross(p, to_pole)
                around = around if np.dot(around, t) >= 0 else -around
                hold = (alpha - ring(phi)) / math.radians(1.0)
                t = unit(t + ds * 4.0 * (around + 0.6 * hold * to_pole))
                arcade -= ds
            else:
                t = unit(t + ds * kind['steer'] * (1.0 - 0.6 * thin) * to_pole)
            binormal = np.cross(p, t)
            turn = (kappa + kink) * ds
            t = t * math.cos(turn) + binormal * math.sin(turn)
            p = unit(p + t * ds / GLOBE_RADIUS_MM)
            t = unit(t - p * np.dot(p, t))
            w *= math.exp(-ds / kind['taper_mm'])
            walked += ds
            alpha, phi = polar(p)
            points.append(p)
            widths.append(w)
            calibres.append(calibre)
            if w < W_MIN_MM or alpha > math.radians(160) or walked > s['budget']:
                break
            if alpha < ring(phi) + kind['stop_margin']:
                if kind['arcades'] and arcade <= 0 and w < 0.05 and 'ring' not in s:
                    arcade = rng.uniform(0.3, 1.4)
                    s['ring'] = True
                elif arcade <= 0:
                    ending = 'dive'
                    break
            joined = field.near(p, w, family) if walked > 0.4 and w < 0.045 else None
            if joined is not None:
                # Run on into the other vessel, so the two touch instead of stopping short.
                points.append(joined)
                widths.append(w)
                calibres.append(calibre)
                ending = 'join'
                break
            if arcade <= 0 and rng.random() < kind['branch_per_mm'] * ds * (1.0 + 1.5 * (alpha < math.radians(55))):
                child_w = w * rng.uniform(*kind['child'])
                w = max(w ** 3 - child_w ** 3, 0.0) ** (1.0 / 3.0)
                angle = rng.choice([-1, 1]) * math.radians(rng.uniform(25, 75))
                b = np.cross(p, t)
                child_t = t * math.cos(angle) + b * math.sin(angle)
                # The parent kinks away from its child.
                t = unit(t * math.cos(angle * -0.3) + b * math.sin(angle * -0.3))
                if child_w >= W_MIN_MM:
                    # A branch runs near its parent's depth and carries its blood.
                    child_depth = float(np.clip(depth + traits.normal(0, 0.015), *kind['depth']))
                    stack.append(dict(p=p, t=child_t, w=child_w, budget=s['budget'] - walked,
                                      family=family, depth=child_depth, venous=venous))
                if w < W_MIN_MM:
                    break
        kernel = np.ones(CALIBRE_SMOOTHING_NODES) / CALIBRE_SMOOTHING_NODES
        padded = np.pad(calibres, CALIBRE_SMOOTHING_NODES // 2, mode='edge')
        widths = list(np.array(widths) * np.exp(np.convolve(padded, kernel, mode='valid')))
        for q, width in zip(points[::4], widths[::4]):
            field.add(q, width, vessel_id)
        line = vessel(points, widths, rng.uniform(*kind['strength']), family, depth, venous)
        line['ending'] = ending
        soften(line, ending, from_start=False)
        if 'family' not in s or not s['family']:
            soften(line, kind['first_end'], from_start=True)
        lines.append(line)
    return lines


def vessel(points, widths, strength, family, depth, venous):
    """A grown vessel: per point its width, depth (mm) and how much of its blood shows (fade)."""
    return dict(points=points, widths=np.array(widths), strength=strength, family=family,
                venous=venous, depths=np.full(len(points), depth), fades=np.ones(len(points)))


def soften(line, ending, from_start):
    """Let one end of `line` taper or dive (see TAPER_MM) instead of stopping short."""
    steps = np.linalg.norm(np.diff(np.array(line['points']), axis=0), axis=1) * GLOBE_RADIUS_MM
    along = np.concatenate([[0.0], np.cumsum(steps)])
    to_end = along if from_start else along[-1] - along
    if ending == 'taper':
        reach = smooth(to_end, 0.0, TAPER_MM)
        line['widths'] = line['widths'] * (0.3 + 0.7 * reach)
        line['fades'] = line['fades'] * reach
    elif ending == 'dive':
        line['depths'] = line['depths'] + DIVE_DEPTH_MM * (1.0 - smooth(to_end, 0.0, DIVE_MM))
        line['fades'] = line['fades'] * smooth(to_end, 0.0, 0.5 * DIVE_MM)


def seeds_round(rng, count, alpha_range, width_range, spread_deg, budget, weight):
    seeds = []
    while len(seeds) < count:
        phi = rng.uniform(-math.pi, math.pi)
        if rng.random() > weight(phi):
            continue
        p = direction(rng.uniform(*alpha_range), phi)
        to_pole = unit(np.array([0.0, 0.0, 1.0]) - p * p[2])
        b = np.cross(p, to_pole)
        angle = math.radians(rng.uniform(-spread_deg, spread_deg))
        seeds.append(dict(p=p, t=to_pole * math.cos(angle) + b * math.sin(angle),
                          w=rng.uniform(*width_range), budget=budget))
    return seeds


def sprouts(rng, lines, count):
    """Side shoots off grown vessels: the fine net between the trunks, each tied to its parent."""
    seeds = []
    weights = np.array([len(line['points']) for line in lines], float)
    while len(seeds) < count:
        line = lines[rng.choice(len(lines), p=weights / weights.sum())]
        points, widths, family, venous = line['points'], line['widths'], line['family'], line['venous']
        i = int(rng.integers(0, len(points) - 1))
        alpha, _ = polar(points[i])
        # Off a stretch that shows in full, or the shoot would start out of nothing.
        if widths[i] < 0.025 or line['fades'][i] < 0.95 or not math.radians(42) < alpha < math.radians(110):
            continue
        p = points[i]
        t = unit(points[i + 1] - p)
        angle = rng.choice([-1, 1]) * math.radians(rng.uniform(50, 110))
        seeds.append(dict(p=p, t=t * math.cos(angle) + np.cross(p, t) * math.sin(angle),
                          w=min(widths[i] * rng.uniform(0.35, 0.7), 0.06),
                          budget=rng.uniform(2.0, 6.0), family=family, venous=venous))
    return seeds


def limbal_plexus(rng, conjunctiva, ring):
    """The plexus (see PLEXUS_RADIALS): radial hairpins fed from the conjunctival vessels near
    the stop ring (see FEED_ALPHA), the rest rising out of the net, and the net running round
    between them. Returns the vessels and how many were fed."""
    terms = [(k, rng.uniform(0, 2 * math.pi), rng.uniform(0.5, 1.0)) for k in (3, 5, 9, 14, 23)]
    patchy = lambda phi: sum(a * math.sin(k * phi + c) for k, c, a in terms) / sum(a for _, _, a in terms)
    weight = lambda phi: (0.7 + 0.3 * abs(math.sin(phi))) * min(1.0, max(0.12, 0.6 + 1.2 * patchy(phi)))

    def walk(alpha, phi, steered, aim, length, turn_at=None):
        """Points from (alpha, phi), heading `steered` rad from straight toward the cornea and
        relaxing to `aim`; past `turn_at` it turns back through a hairpin and runs out again."""
        points, turned, kappa, kink = [direction(alpha, phi)], None, 0.0, 0.0
        radius, back, travelled = rng.uniform(*PLEXUS_LOOP_RADIUS_MM), rng.uniform(*PLEXUS_RETURN_MM), 0.0
        side = rng.choice([-1.0, 1.0])
        while travelled < length:
            # Fine steps through the bend, so the hairpin is round, not a polygon.
            ds = PLEXUS_STEP_MM if turned is None or turned >= math.pi else radius * 0.25
            if turn_at is not None and turned is None and alpha <= turn_at:
                turned = 0.0
            if turned is not None and turned < math.pi:
                steered += side * ds / radius
                turned += ds / radius
            else:
                # Curvature, not heading, walks: meanders a few tenths of a mm long, and kinks.
                target = aim + (math.pi if turned is not None else 0.0)
                kappa += -kappa * 8.0 * ds + PLEXUS_WIGGLE * math.sqrt(ds) * rng.normal()
                kink += -kink * 15.0 * ds + PLEXUS_KINK * math.sqrt(ds) * rng.normal()
                steered += (kappa + kink - (steered - target) * 4.0) * ds
            alpha -= ds * math.cos(steered) / GLOBE_RADIUS_MM
            phi += ds * math.sin(steered) / (GLOBE_RADIUS_MM * math.sin(alpha))
            points.append(direction(alpha, phi))
            travelled += ds
            if turned is not None and turned >= math.pi:
                back -= ds
                if back <= 0:
                    break
        return points

    def plexus_vessel(points, w, depth, venous, strength, fed):
        steps = np.linalg.norm(np.diff(np.array(points), axis=0), axis=1) * GLOBE_RADIUS_MM
        along = np.concatenate([[0.0], np.cumsum(steps)])
        line = vessel(points, w * np.exp(-along / 3.0), strength, frozenset(), depth, venous)
        soften(line, 'taper', from_start=False)
        if not fed:
            soften(line, 'taper', from_start=True)
        return line

    def phi_by_weight():
        while True:
            phi = rng.uniform(-math.pi, math.pi)
            if rng.random() < weight(phi):
                return phi

    feeders = []
    for source in conjunctiva:
        near = [polar(q)[0] < ring(polar(q)[1]) + FEED_ALPHA for q in source['points']]
        if source['ending'] != 'join' and near[-1]:
            feeders.append((source, feed_point(source), 1.0, None))
        for i in range(len(near) - 1):
            ds = np.linalg.norm(source['points'][i + 1] - source['points'][i]) * GLOBE_RADIUS_MM
            if near[i] and source['fades'][i] > 0.95 and rng.random() < BRANCH_PER_MM * ds:
                feeders.append((source, i, rng.uniform(0.4, 0.7), rng.normal(0, 0.5)))
    lines = []
    for source, i, share, heading in feeders:
        p, t = source['points'][i], unit(source['points'][i + 1] - source['points'][i])
        alpha, phi = polar(p)
        if heading is None:
            # Carry on the way it was going.
            e_alpha = np.array([math.cos(alpha) * math.cos(phi), math.cos(alpha) * math.sin(phi), -math.sin(alpha)])
            e_phi = np.array([-math.sin(phi), math.cos(phi), 0.0])
            heading = math.atan2(float(np.dot(t, e_phi)), float(-np.dot(t, e_alpha)))
        points = walk(alpha, phi, heading, rng.normal(0, 0.35), 6.0, turn_at=rng.uniform(*PLEXUS_LOOP_ALPHA))
        w = min(float(source['widths'][i]) * share, PLEXUS_WIDTH_MM[1])
        lines.append(plexus_vessel(points, w, float(source['depths'].min()), source['venous'], source['strength'], True))
    for _ in range(PLEXUS_RADIALS - len(feeders)):
        phi, alpha = phi_by_weight(), rng.uniform(*PLEXUS_START_ALPHA)
        # Some fade out before the limbus instead of looping, so the loops do not line up.
        turn_at = rng.uniform(*PLEXUS_LOOP_ALPHA) if rng.random() > PLEXUS_SHORT else None
        length = 6.0 if turn_at is not None else rng.uniform(0.3, 1.0)
        heading = rng.normal(0, 0.35)
        lines.append(plexus_vessel(walk(alpha, phi, heading, heading, length, turn_at),
                                   rng.uniform(*PLEXUS_WIDTH_MM), rng.uniform(*PLEXUS_DEPTH_MM),
                                   rng.random() < PLEXUS_VENOUS, rng.uniform(*PLEXUS_STRENGTH), False))
    for _ in range(PLEXUS_NET):
        phi = phi_by_weight()
        heading = rng.choice([-1.0, 1.0]) * math.pi / 2 + rng.normal(0, 0.4)
        lines.append(plexus_vessel(walk(rng.uniform(*PLEXUS_NET_ALPHA), phi, heading, heading, rng.uniform(*PLEXUS_NET_MM)),
                                   rng.uniform(*PLEXUS_WIDTH_MM), rng.uniform(*PLEXUS_DEPTH_MM),
                                   rng.random() < PLEXUS_VENOUS, rng.uniform(*PLEXUS_STRENGTH), False))
    return lines, len(feeders)


def feed_point(line):
    """The index FEED_BACK_MM back from a vessel's end."""
    steps = np.linalg.norm(np.diff(np.array(line['points']), axis=0), axis=1) * GLOBE_RADIUS_MM
    back = np.cumsum(steps[::-1])
    return max(len(line['points']) - 2 - int(np.searchsorted(back, FEED_BACK_MM)), 0)


def rasterise(lines, size, value_of):
    """Each polyline as ribbons of quads offset on the sphere, one per CROSS_SECTION entry from
    wide to narrow, into a float layer. `value_of(line, segment)` is a segment's value at the
    axis, or None to leave it out."""
    image = Image.new('F', (size, size), 0.0)
    draw = ImageDraw.Draw(image)
    for line in sorted(lines, key=lambda line: line['widths'][0]):
        values = [value_of(line, segment) for segment in range(len(line['points']) - 1)]
        if all(value is None for value in values):
            continue
        points, widths = line['points'], line['drawn']
        sides = [unit(np.cross(p, points[min(i + 1, len(points) - 1)] - points[max(i - 1, 0)]))
                 for i, p in enumerate(points)]
        for fraction, scale in CROSS_SECTION:
            edges = []
            for p, side, w in zip(points, sides, widths):
                offset = side * (0.5 * fraction * max(w, 0.0)) / GLOBE_RADIUS_MM
                edges.append((to_pixel(unit(p + offset), size), to_pixel(unit(p - offset), size)))
            for (l0, r0), (l1, r1), value in zip(edges, edges[1:], values):
                if value is not None:
                    draw.polygon([l0, r0, r1, l1], fill=float(value * scale))
    return image


def add_segments(line, texel_mm):
    """Per segment between two points: the blood path seen (a double pass, mm), the bulge it
    raises (mm) and its share of each depth level (linear between the two nearest). A vessel
    finer than a texel is drawn a texel wide at its coverage, a faint line instead of gaps."""
    mean = lambda values: 0.5 * (values[:-1] + values[1:])
    line['drawn'] = np.maximum(line['widths'], texel_mm)
    width, depth, fade = mean(line['widths']), mean(line['depths']), mean(line['fades'])
    coverage = width / mean(line['drawn'])
    line['blood'] = 2.0 * width * line['strength'] * fade * coverage
    line['bulge'] = BULGE_PER_WIDTH * width * fade * coverage * np.maximum(1.0 - depth / BULGE_DEPTH_MM, 0.0)
    line['shares'] = [np.interp(depth, DEPTH_LEVELS_MM, unit_level)
                      for unit_level in np.eye(len(DEPTH_LEVELS_MM))]


def layer(lines, size, value_of, supersample):
    image = rasterise(lines, size * supersample, value_of)
    return np.asarray(image.reduce(supersample) if supersample > 1 else image, np.float32)


def gaussian_blur(field, sigma_px):
    """Separable Gaussian by FFT, periodic: the map's edges are the unseen back pole."""
    if sigma_px < 0.3:
        return field
    for axis in (0, 1):
        gain = np.exp(-2 * (np.pi * np.fft.rfftfreq(field.shape[axis]) * sigma_px) ** 2)
        gain = gain[:, None] if axis == 0 else gain[None, :]
        field = np.fft.irfft(np.fft.rfft(field, axis=axis) * gain, n=field.shape[axis], axis=axis)
    return field.astype(np.float32)


def diffusion_length_mm():
    """Per channel (R G B), 1 / mu_eff = 1 / sqrt(3 mua (mua + mus')): the diffusion approximation."""
    mus, mua = np.array(SCLERA_REDUCED_SCATTERING), np.array(SCLERA_ABSORPTION)
    return 10.0 / np.sqrt(3 * mua * (mua + mus))


def polar_noise(rng, alpha, phi, cells_alpha, cells_phi):
    """Value noise on an (alpha, phi) lattice, periodic in phi; the quintic fade leaves no creases."""
    grid = rng.normal(size=(cells_alpha + 2, cells_phi)).astype(np.float32)
    a = alpha / math.pi * cells_alpha
    f = (phi / (2 * math.pi) % 1.0) * cells_phi
    a0, f0 = np.floor(a).astype(int), np.floor(f).astype(int)
    fa, ff = a - a0, f - f0
    fa, ff = fa * fa * fa * (fa * (fa * 6 - 15) + 10), ff * ff * ff * (ff * (ff * 6 - 15) + 10)
    f1 = (f0 + 1) % cells_phi
    top = grid[a0, f0] * (1 - ff) + grid[a0, f1] * ff
    bottom = grid[a0 + 1, f0] * (1 - ff) + grid[a0 + 1, f1] * ff
    return top * (1 - fa) + bottom * fa


def smooth(x, lo, hi):
    t = np.clip((x - lo) / (hi - lo), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def to_srgb(linear):
    linear = np.clip(linear, 0.0, 1.0)
    return np.where(linear <= 0.0031308, 12.92 * linear, 1.055 * np.power(linear, 1 / 2.4) - 0.055)


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    parser.add_argument('--seed', type=int, default=7)
    parser.add_argument('--size', type=int, default=4096)
    parser.add_argument('--out', type=Path, default=REPO / 'data/raw/eye/sclera/sclera_disc.png')
    args = parser.parse_args()
    rng = np.random.default_rng(args.seed)
    traits = np.random.default_rng(args.seed + 1)
    size = args.size
    texels_per_mm = size / (2 * math.pi * GLOBE_RADIUS_MM)
    ring = stop_ring(rng)

    # Nasal and temporal (phi near 0 and pi) carry most vessels; above and below stay sparse.
    sides = lambda phi: 0.15 + 0.85 * abs(math.cos(phi))
    # Episcleral: the anterior ciliary arteries leave the four rectus insertions (cardinal
    # directions), run straight and stop a few mm short of the limbus, where they dive.
    rectus = lambda phi: max(math.cos(2 * phi), 0.0) ** 6
    # Under the conjunctiva and Tenon's capsule, so they merge only among themselves.
    episcleral = grow(rng, traits, Field(), seeds_round(rng, 12, (math.radians(70), math.radians(85)),
                                                      (0.12, 0.25), 8, 14.0, rectus),
                      dict(wiggle=0.6, steer=1.5, taper_mm=20.0, branch_per_mm=0.35, child=(0.4, 0.8),
                           stop_margin=math.radians(8), arcades=False, strength=(0.5, 1.0),
                           depth=(0.3, 0.46), venous=0.4, free_end='dive', first_end='dive'), ring)
    field = Field()
    # Trunks rise from the fornix behind the equator, where the lids would hide where they start.
    trunks = seeds_round(rng, 34, (math.radians(125), math.radians(145)), (0.08, 0.15), 30, 30.0, sides)
    # Depths in mm: the conjunctiva is about 0.24 mm thick, its vessels in the upper half.
    trunk_kind = dict(wiggle=1.4, steer=1.6, taper_mm=40.0, branch_per_mm=0.9, child=(0.3, 0.65),
                      stop_margin=0.0, arcades=True, strength=(0.45, 0.9), depth=(0.02, 0.1), venous=0.05,
                      free_end='taper', first_end='dive')
    twig_kind = dict(wiggle=2.4, steer=0.25, taper_mm=6.0, branch_per_mm=1.4, child=(0.5, 0.85),
                     stop_margin=0.0, arcades=True, strength=(0.2, 0.9), depth=(0.02, 0.12), venous=0.05,
                     free_end='taper', first_end='taper')
    conjunctival = grow(rng, traits, field, trunks, trunk_kind, ring)
    # The fine net, part of it deeper in the conjunctiva; both merge into the trunks.
    shoots = sprouts(rng, conjunctival, 420)
    deeper = grow(rng, traits, field, shoots[:140], dict(twig_kind, strength=(0.3, 0.8), depth=(0.12, 0.24)), ring)
    conjunctival += grow(rng, traits, field, shoots[140:], twig_kind, ring)
    plexus, fed = limbal_plexus(traits, conjunctival + deeper, ring)
    vessels = episcleral + deeper + conjunctival + plexus
    print(f'{len(episcleral)} episcleral, {len(deeper)} deeper, {len(conjunctival)} conjunctival and '
          f'{len(plexus)} limbal vessels ({fed} fed), '
          f'{sum(line["venous"] for line in vessels)} venous')

    # Per channel, a vessel absorbs 1 - exp(-blood absorption x path), the path a double pass (in
    # and back out). Only the share of reflected light that reaches its depth and returns,
    # exp(-2 depth / diffusion length), meets it; the rest scatters back from the tissue above.
    # That darkening reaches the surface blurred by its depth's point spread: deeper is softer,
    # and bluer, because blue light returns before it gets there.
    diffusion = diffusion_length_mm()
    print('diffusion length, mm (R G B):', np.round(diffusion, 3))
    transmittance = np.ones((size, size, 3), np.float32)
    superficial = np.ones((size, size, 3), np.float32)
    for line in vessels:
        add_segments(line, 1.0 / texels_per_mm)
    for level, depth in enumerate(DEPTH_LEVELS_MM):
        def blood_path(line, segment):
            share = line['shares'][level][segment]
            return line['blood'][segment] * share if share > 1e-3 else None
        for venous, blood in ((False, BLOOD_ARTERIAL), (True, BLOOD_VENOUS)):
            chosen = [line for line in vessels if line['venous'] == venous and line['shares'][level].max() > 1e-3]
            supersample = SUPERSAMPLE if depth < SUPERSAMPLED_BELOW_MM else 1
            path = layer(chosen, size, blood_path, supersample)
            if not path.any():
                continue
            reach = np.exp(-2.0 * depth / diffusion)
            for channel in range(3):
                absorbed = gaussian_blur(1.0 - np.exp(-blood[channel] * path), PSF_SIGMA_PER_DEPTH * depth * texels_per_mm)
                transmittance[..., channel] *= 1.0 - reach[channel] * absorbed
                if depth < BULGE_DEPTH_MM:
                    superficial[..., channel] *= 1.0 - reach[channel] * absorbed
    for channel in range(3):
        transmittance[..., channel] *= 1.0 - HALO_FRACTION * gaussian_blur(
            1.0 - superficial[..., channel], HALO_SIGMA_PER_DIFFUSION * diffusion[channel] * texels_per_mm)
    del superficial

    ys, xs = np.mgrid[0:size, 0:size].astype(np.float32)
    u, v = (xs + 0.5) / size - 0.5, (ys + 0.5) / size - 0.5
    alpha = np.minimum(np.hypot(u, v) * 2 * math.pi, math.pi)
    phi = np.arctan2(v, u)
    del xs, ys, u, v
    a = alpha[..., None]

    white = np.array([0.70, 0.67, 0.62], np.float32)
    periphery = np.array([0.72, 0.58, 0.53], np.float32)
    limbal_grey = np.array([0.56, 0.60, 0.65], np.float32)
    base = white + (periphery - white) * smooth(a, math.radians(60), math.radians(120))
    base = base + (limbal_grey - base) * (1 - smooth(a, LIMBUS_ALPHA, math.radians(41))) * 0.8
    mottle = polar_noise(rng, alpha, phi, 60, 110) * 0.6 + polar_noise(rng, alpha, phi, 170, 300) * 0.4
    warm = polar_noise(rng, alpha, phi, 40, 70)
    base = base * (1 + 0.035 * mottle[..., None]) * (1 + 0.03 * warm[..., None] * np.array([1.0, -0.4, -1.0]))
    albedo = base * transmittance
    del transmittance

    bulge = lambda line, segment: line['bulge'][segment] if line['bulge'][segment] > 0 else None
    height = gaussian_blur(layer(vessels, size, bulge, SUPERSAMPLE), FILM_LEVELLING_MM * texels_per_mm)
    height = height * smooth(alpha, *RELIEF_FADE_ALPHA)
    print(f'relief up to {height.max() * 1000:.1f} um')

    rgba = np.empty((size, size, 4), np.uint8)
    rgba[..., :3] = np.round(to_srgb(albedo) * 255)
    rgba[..., 3] = np.clip(np.round(height / HEIGHT_RANGE_MM * 255), 0, 255)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(rgba, 'RGBA').save(args.out, optimize=False, compress_level=6)
    print(f'wrote {args.out}')


if __name__ == '__main__':
    main()
