#!/usr/bin/env python3
"""growScleraVessels.py: the sclera map for the eye bench, grown, not painted.

Vessels grow as branching random walks on the globe (Murray's law at each fork, w^3 shared),
then are rasterised into a disc map: uv = 0.5 + 0.5 * (alpha / pi) * (cos phi, sin phi), alpha
the polar angle from +z about the globe centre, rows top to bottom, as eye/sclera.wesl reads it.
Two layers in one map. RGB: albedo, sRGB-encoded: the white times what the deep vessels let
through, from blood's absorption and each one's depth under scattering tissue. Alpha: the relief
the superficial vessels raise, linear, which is also their blood (RELIEF_PER_BLOOD): sclera.wesl
reads it a second time, shifted along the view, and lays them over the RGB. Seeded, so a run repeats.
Behind, the vessels end where real ones do: vortex veins, the posterior ciliary arteries' ring
round the nerve. A second map, nerve_sheath.png (+ .json, its chart), carries the nerve's dural
sheath from the globe round its foot (nerveSheathChart.py), with the arteries along it
(sheathVessels.py); it needs the nerve's rings and the rectus insertions from a whole_eye.py build
(--nerve, --insertions).
numpy + Pillow only: python3 -I packages/eye-bench/scripts/growScleraVessels.py
"""
import argparse
import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).resolve().parent))
from nerveSheathChart import Sheath  # noqa: E402
from sheathVessels import sheath_vessels  # noqa: E402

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
# share of the axis's path, a cylinder's chord) give a deep one a core and softer flanks.
CROSS_SECTION = ((1.0, 0.6), (0.65, 0.85), (0.35, 1.0))
CALIBRE_SMOOTHING_NODES = 15

# Whole blood's absorption (1/mm, R G B), band-averaged from Prahl's haemoglobin extinction at
# 150 g/L (my reading, roughly: R 600-650, G 500-570, B 450-490 nm); arterial 98 % saturated,
# venous about 50 %, which absorbs red three times more: a darker, bluer red. The superficial
# vessels are all taken arterial: sclera.wesl mirrors it to colour them from alpha (parity test).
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
DIVE_MM = 1.2
DIVE_DEPTH_MM = 0.4
# Light that crossed a vessel leaves the surface up to a diffusion length away, so blood tints
# the tissue round it: a weak tail of this fraction, blurred by half a diffusion length.
HALO_FRACTION = 0.06
HALO_SIGMA_PER_DIFFUSION = 0.5
# Vessels shallower than SUPERFICIAL_DEPTH_MM (fading over its range) lie in the conjunctiva's upper
# half (it is ~0.24 mm thick [S: research doc]), over the sclera, not in it: the light they filter has
# already scattered back, so they show sharp and unblurred, drawn by sclera.wesl from alpha [M]. Their
# blood lifts the surface: RELIEF_PER_BLOOD mm per mm of path, so a vessel at strength 0.7 rises a
# seventh of its width (a third set the highlight's glints apart in lines) [M]. The sheath map has no
# second read: it keeps them in its RGB, and levels its relief over FILM_LEVELLING_MM (about the
# epithelium's thickness) as sclera.wesl's mip read levels the disc's.
SUPERFICIAL_DEPTH_MM = (0.10, 0.14)
# A vessel that dives or surfaces hands over along its path, not at that depth: its superficial share is
# smoothed along it by a Gaussian HANDOVER_SIGMA_MM wide (10 to 90 % over ~2.5 sigma), so the deep share
# starts while the vessel is still shallow, nearly sharp, and blurs on as it sinks; top + deep stays its
# blood [M]. A branch starts at its parent's depth and one that joins another ends at that one's, each
# reaching its own over DIVE_MM, so no step in depth hands over at a fork.
HANDOVER_SIGMA_MM = 0.35
RELIEF_PER_BLOOD = 0.1
FILM_LEVELLING_MM = 0.04
# The white's mottle as value noise in space, so it has no pole on the globe: cells (mm) and weights,
# and a warm-cool drift; the cells are the old polar grids' at the equator [M].
MOTTLE_CELLS_MM = (0.65, 0.24)
MOTTLE_WEIGHTS = (0.6, 0.4)
WARM_CELL_MM = 1.0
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
# Encoding: height = alpha * HEIGHT_RANGE_MM, mirrored in eye/sclera.wesl (parity test); the
# widest superficial trunks rise about 0.04 mm.
HEIGHT_RANGE_MM = 0.08
# No relief this near the limbus, so the cornea's flat limbus band meets the sclera unseen: the
# superficial vessels there go into the RGB instead.
RELIEF_FADE_ALPHA = (math.radians(35.5), math.radians(37.5))
# The anterior ciliary arteries reach the globe in the recti, two per rectus, one in the lateral
# [S: Snell & Lemp, Clinical Anatomy of the Eye], and leave them at the tendon insertions (read off
# the muscles: whole_eye.py's -insertions.json) for the limbus, where they pierce the sclera.
CILIARY_ARTERIES = {'medial rectus': 2, 'inferior rectus': 2, 'superior rectus': 2, 'lateral rectus': 1}
# They start this far back under the tendon, inside its 4 mm melt into the sclera (tendonMelt.ts), so
# they come off the muscle instead of starting on the bare sclera [M].
CILIARY_UNDER_TENDON_MM = (2.5, 4.0)
CILIARY_WIDTH_MM = (0.12, 0.2)  # [M]
# The surface net's trunks rise behind the equator and run forward. Behind, most are veins of a
# vortex vein's catchment, branching off its tributaries (DRAIN_ALPHA, polar about the globe
# centre; at least DRAIN_FROM_EXIT_MM out, at DRAIN_WIDTH of the tributary there); the rest pierce
# the sclera, a short deepening dive [S: Snell & Lemp; the venous drainage to the vortex veins].
EPISCLERAL_TRUNKS = 46
DRAIN_SHARE = 0.45
DRAIN_ALPHA = (math.radians(98), math.radians(126))
DRAIN_FROM_EXIT_MM = 1.0
DRAIN_WIDTH = (0.7, 0.95)
PIERCING_ALPHA = (math.radians(105), math.radians(140))
# A minority comes over the fornix from the lids (7 to 14 mm from the limbus; nasally the plica)
# [S: Snell & Lemp], at staggered places, each diving in over FORNIX_DIVE_MM, so no line of starts shows.
FORNIX_MM = dict(nasal=7.0, temporal=14.0, superior=10.0, inferior=8.0)
FORNIX_SPREAD = (math.radians(-3.0), math.radians(12.0))
FORNIX_TRUNKS = 8
FORNIX_WIDTH_MM = (0.05, 0.1)
FORNIX_DIVE_MM = 2.5
# Behind the fornix lie Tenon's capsule and a sparse episclera. Its veins drain to four vortex
# veins, one per oblique quadrant, leaving the sclera ~6 mm behind the equator (14 to 18 mm
# behind the limbus), the upper pair further back [S: Snell & Lemp; Rutnin 1967]. (phi, alpha) in
# degrees about the globe centre, +x nasal, +y up.
VORTEX_EXITS_DEG = ((45, 116), (135, 119), (-45, 111), (-135, 112))
# Each crosses the sclera obliquely, its canal ~3.5 mm long from the inner opening (toward the
# limbus) [S], seen from outside as a deep bluish shadow; outside it is cut short, a stub ~0.6 mm
# wide [S: 0.5 to 1.2 mm] heading back toward the orbit, under Tenon's capsule [M].
VORTEX_CANAL_MM = 3.5
# Seen through the sclera at one depth while its blood rises out of the inner opening (a canal
# stepping through the depth levels bands), then up to the stub's depth over the last stretch [M].
VORTEX_CANAL_DEPTH_MM = 0.3
VORTEX_CANAL_RISE_MM = 0.6
VORTEX_WIDTH_MM = 0.6  # [S: 0.5 to 1.2 mm]; 0.8 drew a slab four times a trunk's width [M]
VORTEX_STUB_MM = 1.2
VORTEX_STUB_DEPTH_MM = 0.2  # under Tenon's capsule, below the conjunctiva's superficial layer (SUPERFICIAL_DEPTH_MM): no sharp cap in alpha [M]
VORTEX_STUB_LEAVES_MM = 1.2  # tapers, dives and fades over the whole stub
# Taken as one straight double pass, a vein this wide would be black; its wall and the light
# scattered inside it keep it a dark red: the share of that path that counts [M].
VORTEX_BLOOD_SHARE = 0.35
VORTEX_TRIBUTARIES = (4, 6)
VORTEX_TRIBUTARY_WIDTH_MM = (0.1, 0.18)  # wide enough for the trunks branching off them [M]
VORTEX_CLEAR_OF_NERVE_MM = 6.0  # the ring round the nerve is the posterior ciliary arteries' [M]
# The long PCAs run on in the suprachoroidal space, under the sclera, to the ciliary body [S]: seen
# through it, if at all, as a faint deep line along the horizontal meridian.
LONG_PCA_COURSE_WIDTH_MM = 0.2
LONG_PCA_COURSE_DEPTH_MM = 0.62
LONG_PCA_AIM_ALPHA = math.radians(45)  # the ciliary body's back, about [M]
# The sheath's vessels go into the disc map as far as this up the nerve (m, mm; sheathVessels.py),
# past the foot band where the sheath's material still reads the disc map.
DISC_COPY_MAX_M = 1.2
# The sheath map (nerveSheathChart.py): around x along; ~60 texels per mm both ways. Its relief
# range (in its chart, so both renderers read it) clears its widest arteries' rise.
SHEATH_MAP_SIZE = (1024, 2048)
SHEATH_RELIEF_RANGE_MM = 0.08
# The foot's material seam (whole_eye.py: 12.25 to 12.29 mm from the globe centre): the sclera reads
# the disc map up to it, the sheath the sheath map. Short of it, over FOOT_BLEND_V_MM of the chart's
# v (about 1.5 mm out over the globe), the disc map turns into the sheath map's own texels, so the
# two meet equal there, blur and all [M].
FOOT_SEAM_MM = 12.27
FOOT_BLEND_V_MM = 2.0
# For both renderers (in nerve_sheath.json), by the distance from the globe centre (mm): the sheath
# turns from the sclera's wet sheen to the dura's matte over DRY_MM, to DURA_ROUGHNESS (Blender's;
# the browser's blur, in rad, is its square) [M].
DRY_MM = (12.7, 15.0)
DURA_ROUGHNESS = 0.45
# A superficial vessel's blood and bulge as a round tube: nested ribbons (width fraction, share), a
# circle's chord in steps, so the film levels it into a tube, not a flat band with a cliff at its edges.
TUBE_PROFILE = tuple((1.0 - k / 6, math.sqrt(1.0 - (1.0 - (k + 0.5) / 6) ** 2)) for k in range(6))
# The dura: dense collagen as the sclera is, a duller cream-white [M], continuous with the sclera's
# outer layers at the foot [S]; its fibre bundles run along the nerve, (along, across) mm, coarse
# and fine [M], streaking the colour by a few % and raising the surface a few um [M].
DURA_WHITE = (0.66, 0.60, 0.49)
DURA_FIBRE_MM = ((2.5, 0.14), (0.8, 0.06))
DURA_STREAK = 0.045
DURA_FIBRE_RELIEF_MM = 0.006
DURA_BLEND_M = (0.0, 2.0)  # sclera's white to the dura's, from the foot ring up the nerve (m, mm)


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

    def add(self, p, width, depth, vessel):
        self.cells.setdefault(self.key(p), []).append((p, width, depth, vessel))

    def near(self, p, width, family):
        """A point of another vessel close enough to merge into and its depth there, or None."""
        kx, ky, kz = self.key(p)
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for dz in (-1, 0, 1):
                    for q, w, depth, vessel in self.cells.get((kx + dx, ky + dy, kz + dz), ()):
                        if vessel in family:
                            continue
                        if np.linalg.norm(q - p) * GLOBE_RADIUS_MM < JOIN_MM + 0.5 * (w + width):
                            return q, depth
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
        # From its parent's depth to its own (see HANDOVER_SIGMA_MM), by mm walked.
        from_depth = s.get('from_depth', depth)
        depth_at = lambda walked, depth=depth, from_depth=from_depth: depth + (from_depth - depth) * (1.0 - smooth(walked, 0.0, DIVE_MM))
        join_depth = None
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
            to_pole = kind['toward'](p) if 'toward' in kind else ez - p * p[2]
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
            if w < W_MIN_MM or alpha > kind.get('max_alpha', math.radians(160)) or walked > s['budget']:
                break
            if 'stop' in kind and kind['stop'](p):
                ending = 'dive'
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
                joined, join_depth = joined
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
                                      family=family, depth=child_depth, venous=venous, from_depth=float(depth_at(walked))))
                if w < W_MIN_MM:
                    break
        kernel = np.ones(CALIBRE_SMOOTHING_NODES) / CALIBRE_SMOOTHING_NODES
        padded = np.pad(calibres, CALIBRE_SMOOTHING_NODES // 2, mode='edge')
        widths = list(np.array(widths) * np.exp(np.convolve(padded, kernel, mode='valid')))
        line = vessel(points, widths, rng.uniform(*kind['strength']), family, depth, venous)
        along = arc_length(line)
        line['depths'] = depth_at(along)
        if join_depth is not None:
            line['depths'] += (join_depth - line['depths']) * (1.0 - smooth(along[-1] - along, 0.0, DIVE_MM))
        line['ending'] = ending
        soften(line, ending, from_start=False)
        if 'family' not in s or not s['family']:
            soften(line, kind['first_end'], from_start=True)
        for q, width, at in zip(points[::4], widths[::4], line['depths'][::4]):
            field.add(q, width, at, vessel_id)
        lines.append(line)
    return lines


def vessel(points, widths, strength, family, depth, venous):
    """A grown vessel: per point its width, depth (mm) and how much of its blood shows (fade)."""
    return dict(points=points, widths=np.array(widths), strength=strength, family=family,
                venous=venous, depths=np.full(len(points), depth), fades=np.ones(len(points)))


def soften(line, ending, from_start):
    """Let one end of `line` taper or dive (see TAPER_MM) instead of stopping short."""
    along = arc_length(line)
    to_end = along if from_start else along[-1] - along
    if ending == 'taper':
        reach = smooth(to_end, 0.0, TAPER_MM)
        line['widths'] = line['widths'] * (0.3 + 0.7 * reach)
        line['fades'] = line['fades'] * reach
    elif ending in ('dive', 'fornix'):
        reach = DIVE_MM if ending == 'dive' else FORNIX_DIVE_MM
        line['depths'] = line['depths'] + DIVE_DEPTH_MM * (1.0 - smooth(to_end, 0.0, reach))
        line['fades'] = line['fades'] * smooth(to_end, 0.0, 0.5 * reach)


def arc_length(line):
    """Per point, mm along the vessel from its start (on the sheath's surface if it has one)."""
    if 'surface' in line:
        steps = np.linalg.norm(np.diff(line['surface'], axis=0), axis=1)
    else:
        steps = np.linalg.norm(np.diff(np.array(line['points']), axis=0), axis=1) * GLOBE_RADIUS_MM
    return np.concatenate([[0.0], np.cumsum(steps)])


def along_path_blur(values, along, sigma_mm):
    """`values` per point blurred along the path by a Gaussian sigma_mm wide, resampled to an even
    step for it; the ends held, so a constant stays itself."""
    if np.ptp(values) < 1e-6 or along[-1] <= 0:
        return values
    per_sigma = 8
    step = sigma_mm / per_sigma
    grid = np.arange(0.0, along[-1] + step, step)
    radius = 3 * per_sigma
    kernel = np.exp(-0.5 * (np.arange(-radius, radius + 1) / per_sigma) ** 2)
    blurred = np.convolve(np.pad(np.interp(grid, along, values), radius, mode='edge'), kernel / kernel.sum(), mode='valid')
    return np.interp(along, grid, blurred)


def seeds_round(rng, count, alpha_range, width_range, spread_deg, budget, weight):
    """`alpha_range` is a (min, max) pair or a function of phi giving one."""
    seeds = []
    while len(seeds) < count:
        phi = rng.uniform(-math.pi, math.pi)
        if rng.random() > weight(phi):
            continue
        p = direction(rng.uniform(*(alpha_range(phi) if callable(alpha_range) else alpha_range)), phi)
        to_pole = unit(np.array([0.0, 0.0, 1.0]) - p * p[2])
        b = np.cross(p, to_pole)
        angle = math.radians(rng.uniform(-spread_deg, spread_deg))
        seeds.append(dict(p=p, t=to_pole * math.cos(angle) + b * math.sin(angle),
                          w=rng.uniform(*width_range), budget=budget))
    return seeds


def ciliary_seeds(rng, insertions, eye_centre):
    """The anterior ciliary arteries' starts (see CILIARY_ARTERIES): under each rectus's tendon, at
    the insertion's centre or a quarter of its width either side, heading off the muscle's line."""
    seeds = []
    for name, count in CILIARY_ARTERIES.items():
        insertion = insertions[name]
        p = unit(np.array(insertion['centre_mm']) - eye_centre)
        back = np.array(insertion['back'])
        back = unit(back - p * np.dot(p, back))
        across = np.cross(p, back)
        for k in range(count):
            offset = (k - 0.5 * (count - 1)) * 0.5 * insertion['width_mm'] + rng.normal(0, 0.3)
            q = unit(p + (across * offset + back * rng.uniform(*CILIARY_UNDER_TENDON_MM)) / GLOBE_RADIUS_MM)
            seeds.append(dict(p=q, t=unit(-back + q * np.dot(q, back)), w=rng.uniform(*CILIARY_WIDTH_MM), budget=14.0))
    return seeds


def drain_seeds(rng, tributaries, count, exits, weight):
    """Trunks of a vortex vein's catchment (see DRAIN_ALPHA): each branches off a tributary where it
    runs at full blood, heading forward, a vein of the tributary's family at about its depth; `weight(phi)`
    as seeds_round's."""
    weights = np.array([len(line['points']) for line in tributaries], float)
    seeds, tries = [], 0
    while len(seeds) < count and tries < 100000:
        tries += 1
        line = tributaries[rng.choice(len(tributaries), p=weights / weights.sum())]
        i = int(rng.integers(0, len(line['points']) - 1))
        p, w = line['points'][i], float(line['widths'][i])
        alpha, phi = polar(p)
        out = min(np.linalg.norm(p - e) for e in exits) * GLOBE_RADIUS_MM
        if not DRAIN_ALPHA[0] < alpha < DRAIN_ALPHA[1] or out < DRAIN_FROM_EXIT_MM or line['fades'][i] < 0.95 or w < 0.06:
            continue
        if rng.random() > weight(phi):
            continue
        to_pole = unit(np.array([0.0, 0.0, 1.0]) - p * p[2])
        angle = math.radians(rng.uniform(-30, 30))
        seeds.append(dict(p=p, t=to_pole * math.cos(angle) + np.cross(p, to_pole) * math.sin(angle),
                          w=w * rng.uniform(*DRAIN_WIDTH), budget=30.0, family=frozenset({-2}), venous=True,
                          depth=float(np.clip(line['depths'][i], 0.02, 0.12)), from_depth=float(line['depths'][i])))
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
                          budget=rng.uniform(2.0, 6.0), family=family, venous=venous, from_depth=float(line['depths'][i])))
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


def rasterise(lines, shape, value_of, edges_of, wrap=0, profile=CROSS_SECTION):
    """Each polyline as ribbons of quads, one per `profile` entry from wide to narrow, into a
    float layer (rows, columns). `value_of(line, segment)` is a segment's value at the axis, or None
    to leave it out; `edges_of(line, fraction)` gives each point's left and right pixel; a map whose
    x wraps every `wrap` pixels gets the quads that cross its seam on both sides."""
    image = Image.new('F', (shape[1], shape[0]), 0.0)
    draw = ImageDraw.Draw(image)
    for line in sorted(lines, key=lambda line: line['widths'][0]):
        values = [value_of(line, segment) for segment in range(len(line['points']) - 1)]
        if all(value is None for value in values):
            continue
        for fraction, scale in profile:
            edges = edges_of(line, fraction)
            for (l0, r0), (l1, r1), value in zip(edges, edges[1:], values):
                if value is None:
                    continue
                quad = [l0, r0, r1, l1]
                xs = [x for x, _ in quad]
                shifts = [0] + ([wrap] if wrap and min(xs) < 0 else []) + ([-wrap] if wrap and max(xs) > wrap else [])
                for shift in shifts:
                    draw.polygon([(x + shift, y) for x, y in quad], fill=float(value * scale))
    return image


def disc_edges(size):
    """Ribbon edges in the disc map: offset on the sphere across the vessel."""
    def edges_of(line, fraction):
        points, widths = line['points'], line['drawn']
        sides = [unit(np.cross(p, points[min(i + 1, len(points) - 1)] - points[max(i - 1, 0)]))
                 for i, p in enumerate(points)]
        edges = []
        for p, side, w in zip(points, sides, widths):
            offset = side * (0.5 * fraction * max(w, 0.0)) / GLOBE_RADIUS_MM
            edges.append((to_pixel(unit(p + offset), size), to_pixel(unit(p - offset), size)))
        return edges
    return edges_of


def sheath_edges(sheath, width, height):
    """Ribbon edges in the sheath map: offset across the vessel in the surface, x unwrapped along it."""
    def edges_of(line, fraction):
        surface = line['surface']
        side = np.cross(line['normals'], np.gradient(surface, axis=0))
        side = side / np.maximum(np.linalg.norm(side, axis=1, keepdims=True), 1e-12)
        offset = side * (0.5 * fraction * np.maximum(line['drawn'], 0.0))[:, None]
        lx, ly = sheath.pixel(surface + offset, width, height)
        rx, ry = sheath.pixel(surface - offset, width, height)
        lx = np.unwrap(lx * (2 * math.pi / width)) * (width / (2 * math.pi))
        rx = lx + (rx - lx + width / 2) % width - width / 2
        return [((a, b), (c, d)) for a, b, c, d in zip(lx, ly, rx, ry)]
    return edges_of


def add_segments(line, texel_mm):
    """Per segment between two points: the blood path seen (a double pass, mm), the part of it in
    the superficial layer (see SUPERFICIAL_DEPTH_MM) and the rest's share of each depth level
    (linear between the two nearest). A vessel finer than a texel is drawn a texel wide at its
    coverage, a faint line instead of gaps."""
    mean = lambda values: 0.5 * (values[:-1] + values[1:])
    line['drawn'] = np.maximum(line['widths'], texel_mm)
    width, depth, fade = mean(line['widths']), mean(line['depths']), mean(line['fades'])
    coverage = width / mean(line['drawn'])
    line['blood'] = 2.0 * width * line['strength'] * fade * coverage
    superficial = mean(along_path_blur(1.0 - smooth(line['depths'], *SUPERFICIAL_DEPTH_MM), arc_length(line), HANDOVER_SIGMA_MM))
    line['top_blood'] = line['blood'] * superficial
    line['shares'] = [np.interp(depth, DEPTH_LEVELS_MM, unit_level) * (1.0 - superficial)
                      for unit_level in np.eye(len(DEPTH_LEVELS_MM))]


def layer(lines, shape, value_of, supersample, edges_for, wrap=False, profile=CROSS_SECTION):
    """`edges_for(width, height)` gives the ribbon edges at that pixel size."""
    big = (shape[0] * supersample, shape[1] * supersample)
    image = rasterise(lines, big, value_of, edges_for(big[1], big[0]), big[1] if wrap else 0, profile)
    return np.asarray(image.reduce(supersample) if supersample > 1 else image, np.float32)


def gaussian_blur(field, sigma_px):
    """Separable Gaussian over rows and columns (any channels after them) by FFT, periodic: the
    disc map's edges lie past the back pole, the sheath map wraps round the nerve."""
    if sigma_px < 0.3:
        return field
    for axis in (0, 1):
        gain = np.exp(-2 * (np.pi * np.fft.rfftfreq(field.shape[axis]) * sigma_px) ** 2)
        gain = gain.reshape((-1, 1) + (1,) * (field.ndim - 2) if axis == 0 else (1, -1) + (1,) * (field.ndim - 2))
        field = np.fft.irfft(np.fft.rfft(field, axis=axis) * gain, n=field.shape[axis], axis=axis)
    return field.astype(np.float32)


def bilinear(field, x, y, wrap_x=False):
    """`field` (rows, columns[, channels]) at pixel coordinates (x, y), texel centres on integers;
    x wraps if `wrap_x`, else both clamp to the edge."""
    rows, columns = field.shape[:2]
    y = np.clip(y, 0, rows - 1.001)
    x = x % columns if wrap_x else np.clip(x, 0, columns - 1.001)
    x0, y0 = np.floor(x).astype(np.int32), y.astype(np.int32)
    x1 = (x0 + 1) % columns if wrap_x else x0 + 1
    fx, fy = (x - x0).astype(np.float32), (y - y0).astype(np.float32)
    if field.ndim == 3:
        fx, fy = fx[..., None], fy[..., None]
    top = field[y0, x0] * (1 - fx) + field[y0, x1] * fx
    return top * (1 - fy) + (field[y0 + 1, x0] * (1 - fx) + field[y0 + 1, x1] * fx) * fy


def disc_blur(size):
    """`blur(field, sigma_mm)`: a Gaussian sigma_mm wide on the globe, for a disc map's field. Along a
    meridian the map keeps its texels per mm, but round the axis a mm spans alpha / sin(alpha) times
    as many (x1.6 at the equator, x11 at 165 degrees), so an isotropic blur in texels is followed by
    the rest of it round the axis, in a polar resampling of the disc: at the back pole the whole ring.
    Only the change goes back through the resampling, so where there is none the map keeps its detail."""
    texels_per_mm = size / (2 * math.pi * GLOBE_RADIUS_MM)
    ys, xs = np.mgrid[0:size, 0:size].astype(np.float32)
    texel_r = np.hypot(xs + 0.5 - size / 2, ys + 0.5 - size / 2)
    texel_phi = np.arctan2(ys + 0.5 - size / 2, xs + 0.5 - size / 2) % (2 * math.pi)
    del xs, ys

    def blur(field, sigma_mm):
        iso = gaussian_blur(field, sigma_mm * texels_per_mm)
        # The polar samples about half the blur apart at the rim, a texel at most.
        step = max(1.0, 0.5 * sigma_mm * texels_per_mm)
        r = np.arange(int(math.ceil(0.5 * size / step)) + 1, dtype=np.float32) * step
        around = int(math.ceil(math.pi * size / step))
        phi = np.arange(around, dtype=np.float32) * (2 * math.pi / around)
        alpha = np.minimum(2 * math.pi * r / size, math.pi)
        sin = np.sin(alpha)
        ratio = np.where(alpha > 1e-4, sin / np.maximum(alpha, 1e-4), 1.0)
        # What is left to blur round the axis, in radians of phi: sigma^2 (1 - 1 / stretch^2) in mm.
        sigma_phi = sigma_mm * np.sqrt(np.maximum(1.0 - ratio * ratio, 0.0)) / (GLOBE_RADIUS_MM * np.maximum(sin, 1e-6))
        gain = np.exp(-0.5 * (np.arange(len(phi) // 2 + 1)[None, :] * sigma_phi[:, None]) ** 2) - 1.0
        x = size / 2 - 0.5 + r[:, None] * np.cos(phi)[None, :]
        y = size / 2 - 0.5 + r[:, None] * np.sin(phi)[None, :]
        polar = bilinear(iso, x, y)
        del x, y
        if polar.ndim == 3:
            gain = gain[..., None]
        change = np.fft.irfft(np.fft.rfft(polar, axis=1) * gain, n=len(phi), axis=1).astype(np.float32)
        del polar
        return iso + bilinear(change, texel_phi * (len(phi) / (2 * math.pi)), texel_r / step, wrap_x=True)

    return blur


def diffusion_length_mm():
    """Per channel (R G B), 1 / mu_eff = 1 / sqrt(3 mua (mua + mus')): the diffusion approximation."""
    mus, mua = np.array(SCLERA_REDUCED_SCATTERING), np.array(SCLERA_ABSORPTION)
    return 10.0 / np.sqrt(3 * mua * (mua + mus))


def noise_grid(rng, cells_a, cells_f):
    return rng.normal(size=(cells_a + 2, cells_f)).astype(np.float32)


def lattice_noise(grid, a, f):
    """Value noise at lattice coordinates (a, f), periodic in f; the quintic fade leaves no creases."""
    cells_f = grid.shape[1]
    a0, f0 = np.floor(a).astype(int), np.floor(f)
    fa, ff = a - a0, f - f0
    fa, ff = fa * fa * fa * (fa * (fa * 6 - 15) + 10), ff * ff * ff * (ff * (ff * 6 - 15) + 10)
    f0 = f0.astype(int) % cells_f
    f1 = (f0 + 1) % cells_f
    top = grid[a0, f0] * (1 - ff) + grid[a0, f1] * ff
    bottom = grid[a0 + 1, f0] * (1 - ff) + grid[a0 + 1, f1] * ff
    return top * (1 - fa) + bottom * fa


def space_noise(points, cell_mm, seed, chunk=1 << 21):
    """Value noise at `points` (..., 3, mm) on a cubic lattice of `cell_mm`, the lattice values hashed
    from their coordinates and `seed` (uniform, scaled to unit variance as noise_grid's), quintic fade."""
    flat = points.reshape(-1, 3)
    out = np.empty(len(flat), np.float32)
    for start in range(0, len(flat), chunk):
        q = flat[start:start + chunk] / cell_mm
        base = np.floor(q).astype(np.int64)
        t = q - base
        t = t * t * t * (t * (t * 6 - 15) + 10)
        total = np.zeros(len(q), np.float32)
        for corner in np.ndindex(2, 2, 2):
            h = np.full(len(q), seed, np.uint32)
            for axis, (offset, prime) in enumerate(zip(corner, (0x8DA6B343, 0xD8163841, 0xCB1AB31F))):
                h ^= (base[:, axis] + offset).astype(np.uint32) * np.uint32(prime)
                # lowbias32 (C. Wellons): a full avalanche per axis.
                h ^= h >> np.uint32(16)
                h *= np.uint32(0x7FEB352D)
                h ^= h >> np.uint32(15)
                h *= np.uint32(0x846CA68B)
                h ^= h >> np.uint32(16)
            weight = np.prod(np.where(np.array(corner, bool), t, 1 - t), axis=1)
            total += weight * (h.astype(np.float32) * (2.0 / 2 ** 32) - 1.0)
        out[start:start + chunk] = total * math.sqrt(3.0)
    return out.reshape(points.shape[:-1])


def smooth(x, lo, hi):
    t = np.clip((x - lo) / (hi - lo), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def to_srgb(linear):
    linear = np.clip(linear, 0.0, 1.0)
    return np.where(linear <= 0.0031308, 12.92 * linear, 1.055 * np.power(linear, 1 / 2.4) - 0.055)


def sclera_base(points, seeds):
    """The white under the vessels at `points` (..., 3, mm from the globe centre), linear: warmer
    behind the equator, grey at the limbus, mottled by noise in space (see MOTTLE_CELLS_MM)."""
    a = np.arctan2(np.hypot(points[..., 0], points[..., 1]), points[..., 2])[..., None]
    white = np.array([0.70, 0.67, 0.62], np.float32)
    periphery = np.array([0.72, 0.58, 0.53], np.float32)
    limbal_grey = np.array([0.56, 0.60, 0.65], np.float32)
    base = white + (periphery - white) * smooth(a, math.radians(60), math.radians(120))
    base = base + (limbal_grey - base) * (1 - smooth(a, LIMBUS_ALPHA, math.radians(41))) * 0.8
    mottle = sum(weight * space_noise(points, cell, seed) for cell, weight, seed in zip(MOTTLE_CELLS_MM, MOTTLE_WEIGHTS, seeds))
    warm = space_noise(points, WARM_CELL_MM, seeds[-1])
    return base * (1 + 0.035 * mottle[..., None]) * (1 + 0.03 * warm[..., None] * np.array([1.0, -0.4, -1.0]))


def fornix_alpha(phi):
    """The fornix line (see FORNIX_MM) as a polar angle about the globe centre."""
    c, s = math.cos(phi), math.sin(phi)
    depth = c * c * FORNIX_MM['nasal' if c > 0 else 'temporal'] + s * s * FORNIX_MM['superior' if s > 0 else 'inferior']
    return LIMBUS_ALPHA + depth / GLOBE_RADIUS_MM


def vortex_veins(rng, traits, nerve_dir, ring):
    """Per quadrant (see VORTEX_EXITS_DEG): the vein's oblique canal through the sclera (seen deep,
    bluish), its cut stub at the exit, and the episcleral veins that drain into it there. Returns
    canals and stubs, the tributaries, and the exits."""
    lines, seeds = [], []
    for phi_deg, alpha_deg in VORTEX_EXITS_DEG:
        phi = math.radians(phi_deg + rng.normal(0, 4))
        alpha = math.radians(alpha_deg + rng.normal(0, 1.5))
        exit_dir = direction(alpha, phi)
        canal = [direction(a, phi) for a in np.linspace(alpha - VORTEX_CANAL_MM / GLOBE_RADIUS_MM, alpha, 40)]
        line = vessel(canal, np.linspace(0.5, VORTEX_WIDTH_MM, 40), VORTEX_BLOOD_SHARE, frozenset(), 0.0, True)
        along = np.linspace(0.0, VORTEX_CANAL_MM, 40)
        rise = smooth(along, VORTEX_CANAL_MM - VORTEX_CANAL_RISE_MM, VORTEX_CANAL_MM)
        line['depths'] = VORTEX_CANAL_DEPTH_MM + (VORTEX_STUB_DEPTH_MM - VORTEX_CANAL_DEPTH_MM) * rise
        line['fades'] = smooth(along, 0.0, VORTEX_CANAL_MM)
        lines.append(line)
        # Back, and a little round, toward the orbit.
        turn = rng.normal(0, 0.15)
        stub = [direction(alpha + d / GLOBE_RADIUS_MM, phi + turn * d / GLOBE_RADIUS_MM) for d in np.linspace(0, VORTEX_STUB_MM, 16)]
        stub = vessel(stub, np.full(16, VORTEX_WIDTH_MM), VORTEX_BLOOD_SHARE, frozenset(), VORTEX_STUB_DEPTH_MM, True)
        # Cut where it turns off the surface into the orbit: narrower and gone over its last part.
        leaving = smooth(np.linspace(VORTEX_STUB_MM, 0, 16), 0.0, VORTEX_STUB_LEAVES_MM)
        stub['widths'] = stub['widths'] * (0.25 + 0.75 * leaving)
        stub['depths'] = stub['depths'] + DIVE_DEPTH_MM * (1.0 - leaving)
        stub['fades'] = leaving
        lines.append(stub)
        count = int(rng.integers(VORTEX_TRIBUTARIES[0], VORTEX_TRIBUTARIES[1] + 1))
        start = rng.uniform(0, 2 * math.pi)
        to_pole = unit(np.array([0.0, 0.0, 1.0]) - exit_dir * exit_dir[2])
        across = np.cross(exit_dir, to_pole)
        for k in range(count):
            angle = start + 2 * math.pi * (k + rng.uniform(-0.3, 0.3)) / count
            seeds.append(dict(p=exit_dir, t=to_pole * math.cos(angle) + across * math.sin(angle),
                              w=rng.uniform(*VORTEX_TRIBUTARY_WIDTH_MM), budget=rng.uniform(4.0, 10.0),
                              family=frozenset({-1}), exit=exit_dir))
    exits = [seed['exit'] for seed in seeds]
    away = lambda p: p - min(exits, key=lambda e: np.linalg.norm(p - e))
    near_nerve = lambda p: np.linalg.norm(p - nerve_dir) * GLOBE_RADIUS_MM < VORTEX_CLEAR_OF_NERVE_MM
    tributaries = grow(rng, traits, Field(), seeds,
                       dict(wiggle=1.3, steer=0.7, taper_mm=9.0, branch_per_mm=0.55, child=(0.4, 0.8),
                            stop_margin=math.radians(6), arcades=False, strength=(0.45, 0.85), depth=(0.06, 0.14),
                            venous=1.0, free_end='taper', first_end='join', toward=away, stop=near_nerve,
                            max_alpha=math.radians(178)), ring)
    return lines, tributaries, list({tuple(e) for e in exits})


def long_pca_courses(rng, traits, entries, ring):
    """Each long PCA on from where it enters: in the suprachoroidal space under the sclera, along the
    horizontal meridian on its side toward the ciliary body (see LONG_PCA_COURSE_DEPTH_MM)."""
    lines = []
    for p in entries:
        aim = direction(LONG_PCA_AIM_ALPHA, 0.0 if p[0] > 0 else math.pi)
        toward = lambda q, aim=aim: aim - q * np.dot(q, aim)
        seed = dict(p=p, t=unit(toward(p)), w=LONG_PCA_COURSE_WIDTH_MM, budget=40.0, depth=LONG_PCA_COURSE_DEPTH_MM, venous=False)
        lines += grow(rng, traits, Field(), [seed],
                      dict(wiggle=0.25, steer=3.0, taper_mm=300.0, branch_per_mm=0.0, child=(0.5, 0.6),
                           stop_margin=math.radians(12), arcades=False, strength=(0.8, 0.9), depth=(0.6, 0.64),
                           venous=0.0, free_end='dive', first_end='dive', max_alpha=math.radians(178), toward=toward), ring)
    return lines


def on_both_maps(lines, eye_centre):
    """The sheath's vessels in the disc map too: their points as directions from the globe centre,
    each cut to the stretch that lies on the globe (the disc map is not read up the nerve)."""
    copies = []
    for line in lines:
        offset = line['surface'] - eye_centre
        line['points'] = offset / np.linalg.norm(offset, axis=1, keepdims=True)
        keep = np.flatnonzero(line['m'] <= DISC_COPY_MAX_M)
        if len(keep) < 2:
            continue
        lo, hi = keep.min(), keep.max() + 1
        copies.append({key: (value[lo:hi] if isinstance(value, np.ndarray) and len(value) == len(line['m']) else value)
                       for key, value in line.items()})
    return copies


def optics(vessels, shape, draw, texels_per_mm, base, blur):
    """The deep albedo (base times what the deep vessels let through) and the superficial vessels'
    blood path (mm). Per channel, a deep vessel absorbs 1 - exp(-blood absorption x path), the path a
    double pass (in and back out). Only the share of reflected light that reaches its depth and
    returns, exp(-2 depth / diffusion length), meets it; the rest scatters back from the tissue above.
    That darkening reaches the surface blurred by its depth's point spread: deeper is softer, and
    bluer, because blue light returns before it gets there. The superficial vessels' light has all
    come back (see SUPERFICIAL_DEPTH_MM): sharp, as a tube's chord, filtering it as sclera.wesl does;
    a little of it scatters in the sclera round them first (the halo, in the deep albedo).
    `draw(lines, value_of, supersample, profile)` rasterises into the map, `blur(field, sigma_mm)` blurs it."""
    diffusion = diffusion_length_mm()
    transmittance = np.ones(shape + (3,), np.float32)
    for line in vessels:
        add_segments(line, 1.0 / texels_per_mm)
    for level, depth in enumerate(DEPTH_LEVELS_MM):
        def blood_path(line, segment):
            share = line['shares'][level][segment]
            return line['blood'][segment] * share if share > 1e-3 else None
        absorbed = np.zeros(shape + (3,), np.float32)
        for venous, blood in ((False, BLOOD_ARTERIAL), (True, BLOOD_VENOUS)):
            chosen = [line for line in vessels if line['venous'] == venous and line['shares'][level].max() > 1e-3]
            supersample = SUPERSAMPLE if depth < SUPERSAMPLED_BELOW_MM else 1
            path = draw(chosen, blood_path, supersample)
            # Arteries and veins rarely cross at one depth: their absorption adds.
            absorbed += 1.0 - np.exp(-blood * path[..., None])
        if absorbed.any():
            spread = np.minimum(blur(absorbed, PSF_SIGMA_PER_DEPTH * depth), 1.0)
            transmittance *= 1.0 - np.exp(-2.0 * depth / diffusion) * spread
    top_path = lambda line, segment: line['top_blood'][segment] if line['top_blood'][segment] > 0 else None
    path = draw(vessels, top_path, SUPERSAMPLE, TUBE_PROFILE)
    for channel in range(3):
        transmittance[..., channel] *= 1.0 - HALO_FRACTION * blur(
            1.0 - np.exp(-BLOOD_ARTERIAL[channel] * path), HALO_SIGMA_PER_DIFFUSION * diffusion[channel])
    return base * transmittance, path


def encode(albedo, height, out, relief_range=HEIGHT_RANGE_MM):
    rgba = np.empty(albedo.shape[:2] + (4,), np.uint8)
    rgba[..., :3] = np.round(to_srgb(albedo) * 255)
    rgba[..., 3] = np.clip(np.round(height / relief_range * 255), 0, 255)
    out.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(rgba, 'RGBA').save(out, optimize=False, compress_level=6)
    print(f'wrote {out}, relief up to {height.max() * 1000:.1f} um of {relief_range * 1000:.0f}, '
          f'{int((height > relief_range).sum())} texels clipped')


def sheath_map(out, sheath, lines, seeds, rng, eye_centre):
    """The sheath map: the sclera's white round the foot turning into the dura's up the nerve, its
    fibres along it, and the sheath's vessels, all in its RGB (see RELIEF_PER_BLOOD); its chart beside
    it as JSON. Returns its deep albedo, the vessels on it left out, for the disc map's foot."""
    width, height = SHEATH_MAP_SIZE
    m, psi, spread = sheath.texels(width, height)
    print(f'sheath map: one texel spans up to {spread:.3f} mm along the nerve (more would be a fold)')
    sclera = sclera_base(sheath.at(m, psi) - eye_centre, seeds)
    around = 2 * math.pi * float(np.median(sheath.radius[sheath.m > 0]))
    length = float(sheath.m[-1] - sheath.m[0])
    bundles = noise_grid(rng, int(length / DURA_FIBRE_MM[0][0]) + 2, int(around / DURA_FIBRE_MM[0][1]))
    fine = noise_grid(rng, int(length / DURA_FIBRE_MM[1][0]) + 2, int(around / DURA_FIBRE_MM[1][1]))
    along, turn = m - sheath.m[0], psi / (2 * math.pi)
    fibres = (0.65 * lattice_noise(bundles, along / DURA_FIBRE_MM[0][0], turn * bundles.shape[1])
              + 0.35 * lattice_noise(fine, along / DURA_FIBRE_MM[1][0], turn * fine.shape[1]))
    dura = np.array(DURA_WHITE, np.float32) * (1 + DURA_STREAK * fibres[..., None])
    on_nerve = smooth(m, *DURA_BLEND_M)
    base = sclera + (dura - sclera) * on_nerve[..., None]
    texels_per_mm = 0.5 * (height / (sheath.v_range[1] - sheath.v_range[0]) + width / around)
    draw = lambda chosen, value_of, ss, profile=CROSS_SECTION: layer(chosen, (height, width), value_of, ss,
                                                                     lambda w, h: sheath_edges(sheath, w, h), True, profile)
    deep, path = optics(lines, (height, width), draw, texels_per_mm, base,
                        lambda field, sigma_mm: gaussian_blur(field, sigma_mm * texels_per_mm))
    relief = gaussian_blur(RELIEF_PER_BLOOD * path, FILM_LEVELLING_MM * texels_per_mm)
    relief = relief + DURA_FIBRE_RELIEF_MM * (0.5 + 0.25 * np.clip(fibres, -2, 2)) * on_nerve
    encode(deep * np.exp(-BLOOD_ARTERIAL * path[..., None]), relief, out, SHEATH_RELIEF_RANGE_MM)
    chart = dict(originMm=sheath.origin.round(5).tolist(), axis=sheath.axis.round(6).tolist(),
                 reference=sheath.ref.round(6).tolist(), vRangeMm=[round(v, 4) for v in sheath.v_range],
                 size=[width, height], reliefRangeMm=SHEATH_RELIEF_RANGE_MM, dryMm=list(DRY_MM),
                 duraRoughness=DURA_ROUGHNESS)
    out.with_suffix('.json').write_text(json.dumps(chart, indent=2) + '\n')
    print(f'wrote {out.with_suffix(".json")}')
    return deep


def foot_blend(albedo, alpha, phi, sheath, eye_centre, sheath_albedo):
    """The disc map's deep albedo short of the foot's seam turned into the sheath map's (see
    FOOT_SEAM_MM), in place; the superficial vessels are the same lines in both maps, so the disc
    keeps its own. Both maps are (rows, columns); the sheath map's are sampled bilinear, u wrapping."""
    rows = sheath.table
    i = int(np.argmax(np.median(np.linalg.norm(rows - eye_centre, axis=2), axis=1) >= FOOT_SEAM_MM))
    seam_theta, seam_v = sheath.chart(rows[i])
    order = np.argsort(seam_theta)
    exit_dir = unit(rows[i].mean(axis=0) - eye_centre)
    near = np.flatnonzero((np.sin(alpha) * (np.cos(phi) * exit_dir[0] + np.sin(phi) * exit_dir[1])
                           + np.cos(alpha) * exit_dir[2]).ravel() > math.cos(0.6))
    a, f = alpha.ravel()[near], phi.ravel()[near]
    directions = np.stack([np.sin(a) * np.cos(f), np.sin(a) * np.sin(f), np.cos(a)], axis=1)
    # Where the surface lies in each direction: the rings' radius by their angle off the exit.
    offsets = rows[: i + 1] - eye_centre
    radii = np.linalg.norm(offsets, axis=2)
    off_exit = np.median(np.arccos(np.clip((offsets / radii[..., None]) @ exit_dir, -1, 1)), axis=1)
    radius = np.interp(np.arccos(np.clip(directions @ exit_dir, -1, 1)), off_exit[::-1], np.median(radii, axis=1)[::-1])
    points = eye_centre + radius[:, None] * directions
    theta, v = sheath.chart(points)
    v_seam = np.interp(theta, seam_theta[order], seam_v[order], period=2 * math.pi)
    weight = smooth(v, v_seam - FOOT_BLEND_V_MM, v_seam)
    h, w = sheath_albedo.shape[:2]
    x, y = sheath.pixel(points, w, h)
    flat_albedo = albedo.reshape(-1, 3)
    flat_albedo[near] += (bilinear(sheath_albedo, x - 0.5, y - 0.5, wrap_x=True) - flat_albedo[near]) * weight[:, None]
    print(f'foot: {int((weight > 0).sum())} disc texels take the sheath map\'s, seam at {np.median(seam_v):.2f} mm of v')


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    parser.add_argument('--seed', type=int, default=7)
    parser.add_argument('--size', type=int, default=4096)
    parser.add_argument('--out', type=Path, default=REPO / 'data/raw/eye/sclera/sclera_disc.png')
    parser.add_argument('--sheath-out', type=Path, default=REPO / 'data/raw/eye/sclera/nerve_sheath.png')
    parser.add_argument('--nerve', type=Path, default=REPO / 'data/raw/eye/rloct/whole-eye-de98-nerve.json')
    parser.add_argument('--insertions', type=Path, default=REPO / 'data/raw/eye/rloct/whole-eye-de98-insertions.json')
    args = parser.parse_args()
    rng = np.random.default_rng(args.seed)
    traits = np.random.default_rng(args.seed + 1)
    # The back draws from its own stream, so the front's layout does not move when it changes.
    back = np.random.default_rng(args.seed + 2)
    size = args.size
    texels_per_mm = size / (2 * math.pi * GLOBE_RADIUS_MM)
    ring = stop_ring(rng)
    nerve = json.loads(args.nerve.read_text())
    eye_centre = np.array(nerve['eye_centre_mm'])
    sheath = Sheath(nerve)

    # The back first: the front's veins drain into the vortex veins' tributaries.
    on_sheath = sheath_vessels(back, sheath)
    for line in on_sheath:
        soften(line, line['ending'], from_start=False)
        soften(line, line['start'], from_start=True)
    sheath_on_globe = on_both_maps(on_sheath, eye_centre)
    long_pcas = long_pca_courses(back, traits, [line['points'][-1] for line in on_sheath if line['start'] == 'cut'], ring)
    vortex, tributaries, exits = vortex_veins(back, traits, unit(np.array(nerve['exit_centre_mm']) - eye_centre), ring)

    # Nasal and temporal (phi near 0 and pi) carry most vessels; above and below stay sparse.
    sides = lambda phi: 0.15 + 0.85 * abs(math.cos(phi))
    # Episcleral: the anterior ciliary arteries rise out of the rectus tendons, run forward and
    # pierce the sclera a few mm short of the limbus. Under the conjunctiva and Tenon's capsule, so
    # they merge only among themselves.
    episcleral = grow(rng, traits, Field(), ciliary_seeds(rng, json.loads(args.insertions.read_text()), eye_centre),
                      dict(wiggle=0.6, steer=1.5, taper_mm=20.0, branch_per_mm=0.15, child=(0.3, 0.6),
                           stop_margin=math.radians(8), arcades=False, strength=(0.5, 1.0),
                           depth=(0.12, 0.25), venous=0.25, free_end='dive', first_end='dive'), ring)
    field = Field()
    # The trunks: most off the vortex veins' tributaries, the rest piercing the sclera behind the
    # equator, a few over the fornix (see EPISCLERAL_TRUNKS, FORNIX_TRUNKS).
    draining = round(DRAIN_SHARE * EPISCLERAL_TRUNKS)
    piercing = seeds_round(rng, EPISCLERAL_TRUNKS - draining, PIERCING_ALPHA, (0.08, 0.15), 30, 30.0, sides)
    fornix = seeds_round(rng, FORNIX_TRUNKS, lambda phi: tuple(fornix_alpha(phi) + s for s in FORNIX_SPREAD),
                         FORNIX_WIDTH_MM, 30, 15.0, sides)
    # Depths in mm: the conjunctiva is about 0.24 mm thick, its vessels in the upper half.
    trunk_kind = dict(wiggle=1.4, steer=1.6, taper_mm=40.0, branch_per_mm=0.9, child=(0.3, 0.65),
                      stop_margin=0.0, arcades=True, strength=(0.45, 0.9), depth=(0.02, 0.1), venous=0.05,
                      free_end='taper', first_end='dive')
    twig_kind = dict(wiggle=2.4, steer=0.25, taper_mm=6.0, branch_per_mm=1.4, child=(0.5, 0.85),
                     stop_margin=0.0, arcades=True, strength=(0.2, 0.9), depth=(0.02, 0.12), venous=0.05,
                     free_end='taper', first_end='taper')
    conjunctival = (grow(rng, traits, field, drain_seeds(rng, tributaries, draining, exits, sides) + piercing, trunk_kind, ring)
                    + grow(rng, traits, field, fornix, dict(trunk_kind, first_end='fornix'), ring))
    # The fine net, part of it deeper in the conjunctiva; both merge into the trunks.
    shoots = sprouts(rng, conjunctival, 420)
    deeper = grow(rng, traits, field, shoots[:140], dict(twig_kind, strength=(0.3, 0.8), depth=(0.12, 0.24)), ring)
    conjunctival += grow(rng, traits, field, shoots[140:], twig_kind, ring)
    plexus, fed = limbal_plexus(traits, conjunctival + deeper, ring)
    vortex += tributaries
    vessels = episcleral + deeper + conjunctival + plexus + vortex + long_pcas + sheath_on_globe
    print(f'{len(episcleral)} episcleral, {len(deeper)} deeper, {len(conjunctival)} conjunctival and '
          f'{len(plexus)} limbal vessels ({fed} fed); {len(vortex)} vortex, {len(long_pcas)} long PCA and '
          f'{len(on_sheath)} sheath vessels; {sum(line["venous"] for line in vessels)} venous')
    print('diffusion length, mm (R G B):', np.round(diffusion_length_mm(), 3))

    ys, xs = np.mgrid[0:size, 0:size].astype(np.float32)
    u, v = (xs + 0.5) / size - 0.5, (ys + 0.5) / size - 0.5
    alpha = np.minimum(np.hypot(u, v) * 2 * math.pi, math.pi)
    phi = np.arctan2(v, u)
    del xs, ys, u, v
    seeds = [int(seed) for seed in rng.integers(0, 2 ** 32, len(MOTTLE_CELLS_MM) + 1)]
    draw = lambda chosen, value_of, ss, profile=CROSS_SECTION: layer(chosen, (size, size), value_of, ss,
                                                                     lambda w, h: disc_edges(w), False, profile)
    sheath_albedo = sheath_map(args.sheath_out, sheath, on_sheath, seeds, back, eye_centre)
    points = GLOBE_RADIUS_MM * np.stack([np.sin(alpha) * np.cos(phi), np.sin(alpha) * np.sin(phi), np.cos(alpha)], axis=-1)
    albedo, path = optics(vessels, (size, size), draw, texels_per_mm, sclera_base(points, seeds), disc_blur(size))
    del points
    foot_blend(albedo, alpha, phi, sheath, eye_centre, sheath_albedo)
    # Short of the limbus the superficial vessels' filter moves from alpha into the RGB, the same exp().
    in_relief = smooth(alpha, *RELIEF_FADE_ALPHA)
    albedo *= np.exp(-BLOOD_ARTERIAL * (path * (1.0 - in_relief))[..., None])
    encode(albedo, RELIEF_PER_BLOOD * path * in_relief, args.out)


if __name__ == '__main__':
    main()
