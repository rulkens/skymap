"""sheathVessels.py: the vessels on the optic nerve's sheath and round its foot, walked on the sheath's
(m, psi) surface (nerveSheathChart.py). growScleraVessels.py draws them into both maps.

The posterior ciliary arteries (PCAs) arrive along the nerve, one medial and one lateral trunk (Hayreh
2004: usually two or three) [S], cut where the model cuts the nerve. Near the globe each divides into
the short PCAs, 10 to 20 of which pierce the sclera in a ring within a few mm of the nerve [S], and
runs on as a long PCA to enter further out on the horizontal meridian [S]. The dura itself carries only
a sparse fine net, branches of these [S]; it is dense collagen, near white, not a vascular tissue.
"""
import math

import numpy as np

STEP_MM = 0.04
# Widths (mm): trunk and long PCA [M] (the ophthalmic artery is ~1.5 mm, its PCAs a fraction);
# short PCAs [M], at most 0.2 mm; the dura's net hair-fine [M].
TRUNK_WIDTH_MM = (0.3, 0.38)
LONG_PCA_WIDTH_MM = 0.2
SHORT_PCA_WIDTH_MM = (0.09, 0.15)
SHORT_PCAS_PER_TRUNK = (7, 9)
# Where the short PCAs leave their trunk (m, mm up the nerve from the foot) and where they pierce
# the sclera (m below 0 runs out over the globe: the foot ring is ~3.3 mm from the nerve's centre,
# so -0.3 .. -2.3 enters 3.6 .. 5.6 mm from it) [S: "within a few mm of the nerve"].
SHORT_PCA_BRANCH_M = (0.8, 7.0)
SHORT_PCA_ENTRY_M = (-2.3, -0.3)
SHORT_PCA_FORK = 0.35  # share that forks once before entering, a pair of entries close together [M]
LONG_PCA_ENTRY_M = -2.7  # ~6 mm from the nerve's centre, nasal and temporal [S]
# Each trunk sweeps its own half of the nerve; a short PCA aims this far round from its trunk (rad).
SHORT_PCA_SPREAD = 1.7
# The dura's net: branches off the arteries, mostly along the nerve, a few mm long [M].
DURAL_TWIGS = 16
DURAL_WIDTH_MM = (0.02, 0.045)
DURAL_LENGTH_MM = (1.5, 5.0)
# Episcleral twigs off the short PCAs where they enter, running out a little before they dive [S].
EPISCLERAL_TWIGS = 10
EPISCLERAL_LENGTH_MM = (0.8, 2.5)
DEPTH_ON_SHEATH_MM = (0.015, 0.03)  # in the loose adventitia over the dura, raising it [M]
DEPTH_IN_DURA_MM = (0.03, 0.1)


def angle_diff(a, b):
    return (a - b + math.pi) % (2 * math.pi) - math.pi


def walk(rng, sheath, m, psi, heading, length, target=None, wiggle=0.8, steer=2.5, along=0.0, floor=None):
    """(m, psi) from a start, heading in the surface's own frame (0 toward the globe, +pi/2 toward
    +psi). The curvature walks (Ornstein-Uhlenbeck), so it meanders; `target` (m, psi) pulls it
    there, `along` pulls it back to running along the nerve. Stops at the target ring (m below the
    target's) or after `length` mm."""
    ms, psis, kappa, walked = [m], [psi], 0.0, 0.0
    while walked < length:
        radius = float(sheath.radius_at(m))
        kappa += -kappa * 4.0 * STEP_MM + wiggle * math.sqrt(STEP_MM) * rng.normal()
        pull = 0.0
        if target is not None:
            pull = steer * angle_diff(math.atan2(angle_diff(target[1], psi) * radius, m - target[0]), heading)
        if along:
            nearest = 0.0 if math.cos(heading) > 0 else math.pi
            pull += along * angle_diff(nearest, heading)
        heading += (kappa + pull) * STEP_MM
        m -= STEP_MM * math.cos(heading)
        psi += STEP_MM * math.sin(heading) / radius
        walked += STEP_MM
        ms.append(m)
        psis.append(psi)
        if target is not None and m <= target[0]:
            break
        if floor is not None and m <= floor:
            break
    return np.array(ms), np.array(psis), heading


def line(sheath, ms, psis, widths, depth, venous, strength, start, end):
    """A vessel as growScleraVessels draws it, with its surface points and normals for the sheath map."""
    return dict(m=ms, psi=psis, surface=sheath.at(ms, psis), normals=sheath.normal(ms, psis), widths=np.asarray(widths, float),
                depths=np.full(len(ms), depth), fades=np.ones(len(ms)), strength=strength, venous=venous,
                family=frozenset(), start=start, ending=end)


def sheath_vessels(rng, sheath):
    """The PCAs, their short and long branches, the dura's net and the twigs round the entries."""
    lines, arteries = [], []
    top = float(sheath.m[-1]) - 0.05
    for side_x in (1.0, -1.0):  # medial (nasal, +x), then lateral
        side = sheath.psi_toward(np.array([side_x, 0.0, 0.0]))
        # The trunk runs the nerve's length to the foot, wavy, then on as the long PCA.
        width = rng.uniform(*TRUNK_WIDTH_MM)
        ms, psis, _ = walk(rng, sheath, top, side + rng.normal(0, 0.15), 0.0, 60.0,
                           target=(LONG_PCA_ENTRY_M, side), wiggle=1.0, steer=0.35)
        count = int(rng.integers(SHORT_PCAS_PER_TRUNK[0], SHORT_PCAS_PER_TRUNK[1] + 1))
        branch_m = np.sort(rng.uniform(*SHORT_PCA_BRANCH_M, count))[::-1]
        widths = np.full(len(ms), width)
        depth = rng.uniform(*DEPTH_ON_SHEATH_MM)
        for bm in branch_m:
            i = int(np.argmin(np.abs(ms - bm)))
            child = rng.uniform(*SHORT_PCA_WIDTH_MM)
            # Murray's law at the fork, but the trunk keeps at least the long PCA's calibre.
            width = max((width**3 - child**3) ** (1 / 3), LONG_PCA_WIDTH_MM)
            widths[i:] = width
            aim = side + rng.uniform(-SHORT_PCA_SPREAD, SHORT_PCA_SPREAD)
            entry = rng.uniform(*SHORT_PCA_ENTRY_M)
            heading = 0.6 * math.copysign(1.0, angle_diff(aim, psis[i]))
            bms, bpsis, bheading = walk(rng, sheath, ms[i], psis[i], heading, 30.0, target=(entry, aim), wiggle=1.4)
            if rng.random() < SHORT_PCA_FORK and len(bms) > 20:
                # Forks in the last mm or so before the globe.
                j = max(int(np.searchsorted(-bms, -min(1.2, bms[0] - 0.2))), 1)
                fw = child * 0.8
                fms, fpsis, _ = walk(rng, sheath, bms[j], bpsis[j], bheading + rng.choice([-0.9, 0.9]), 30.0,
                                     target=(entry - rng.uniform(0.2, 0.6), aim + rng.uniform(-0.35, 0.35)), wiggle=1.4)
                lines.append(line(sheath, fms, fpsis, np.full(len(fms), fw), depth, False, 0.9, 'join', 'dive'))
            lines.append(line(sheath, bms, bpsis, np.full(len(bms), child), depth, False, 0.9, 'join', 'dive'))
            arteries.append(lines[-1])
        lines.append(line(sheath, ms, psis, widths, depth, False, 0.95, 'cut', 'dive'))
        arteries.append(lines[-1])
    for _ in range(DURAL_TWIGS):
        parent = arteries[int(rng.integers(len(arteries)))]
        on_nerve = np.flatnonzero(parent['m'] > 1.0)
        if not len(on_nerve):
            continue
        i = int(rng.choice(on_nerve))
        heading = rng.choice([-1, 1]) * rng.uniform(0.9, 2.2)
        tm, tpsi, _ = walk(rng, sheath, parent['m'][i], parent['psi'][i], heading, rng.uniform(*DURAL_LENGTH_MM),
                           wiggle=3.0, along=1.2, floor=0.3)
        w = rng.uniform(*DURAL_WIDTH_MM)
        lines.append(line(sheath, tm, tpsi, w * np.exp(-np.linspace(0, 1, len(tm))), rng.uniform(*DEPTH_IN_DURA_MM),
                          rng.random() < 0.4, 0.8, 'join', 'taper'))
    entries = [a for a in arteries if a['ending'] == 'dive' and a['m'][-1] < 0]
    for _ in range(EPISCLERAL_TWIGS):
        parent = entries[int(rng.integers(len(entries)))]
        i = max(len(parent['m']) - int(rng.integers(5, 15)), 0)
        tm, tpsi, _ = walk(rng, sheath, parent['m'][i], parent['psi'][i], rng.uniform(-1.0, 1.0), rng.uniform(*EPISCLERAL_LENGTH_MM),
                           wiggle=3.0, floor=float(sheath.m[0]) + 0.3)
        lines.append(line(sheath, tm, tpsi, np.full(len(tm), rng.uniform(0.025, 0.05)), rng.uniform(0.03, 0.08),
                          False, 0.8, 'join', 'dive'))
    return lines

