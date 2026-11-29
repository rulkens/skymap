"""modelledCone.py: a cone's modelled parts (HFseg1 holds only pedicles and short Henle fibre stubs), for
bakeGanglionChain.py and bakeChainNeighbours.py (one recipe; a neighbour gets its own seed and sizes).
One centreline runs from the outer segment's tip up through the inner segment and soma, then out along the
Henle fibre into the real pedicle or stub; one radius profile is swept along it and cut into the four parts. Where
two parts meet, each closes with a dome inside the other, so they meet edge to edge with no seam step.
Sizes are for a human foveal-slope cone (its segments sit 0.16 mm from the pit); source keys ([CS11]
etc.) are SOURCES below, which the bake copies into the JSON; [M] marks a modelling choice.
"""
import numpy as np
from scipy.interpolate import CubicSpline, PchipInterpolator

SOURCES = {
    'CS11': 'Spaide R.F., Curcio C.A. (2011) Anatomical correlates to the bands seen in the outer retina by OCT. '
            'Retina 31:1609. Table 1 (myoid, ellipsoid, OS, cilium, calyceal processes, OS tip to RPE). '
            'https://pmc.ncbi.nlm.nih.gov/articles/PMC3619110/',
    'C11': 'Curcio C.A. et al. (2011) Human chorioretinal layer thicknesses measured in macula-wide, high-resolution '
           'histologic sections. IOVS 52:3943. Table 1 (myoid, ellipsoid, cone inner fibre, ONL). '
           'https://pmc.ncbi.nlm.nih.gov/articles/PMC3175964/',
    'Sc14': 'Scoles D. et al. (2014) In vivo imaging of human cone photoreceptor inner segments. IOVS 55:4244. '
            '(IS diameter 3.0 µm at 1°.) https://pmc.ncbi.nlm.nih.gov/articles/PMC4095721/',
    'J17': 'Jonnal R.S. et al. (2017) The properties of outer retinal band three investigated with adaptive-optics '
           'OCT. IOVS. (Cone OS 22 µm at 2°.) https://pmc.ncbi.nlm.nih.gov/articles/PMC5586965/',
    'YH86': 'Yuodelis C., Hendrickson A. (1986) A qualitative and quantitative analysis of the human fovea during '
            'development. Vision Res 26:847. (OS 25-45 µm on the foveal slope.)',
    'B80': 'Borwein B. et al. (1980) The ultrastructure of monkey foveal photoreceptors. Am J Anat 159:125. '
           '(OS ~1.0 µm at the base, ~0.6 at the tip; macaque, read second-hand.)',
    'S12': 'Sjöstrand J. et al. (2012) Henle fibre angle to the ELM, a few degrees up to ~6° near 0.9 mm. '
           'Acta Ophthalmol, meeting abstract S024.',
    'D07': 'Drasdo N. et al. (2007) The length of Henle fibers in the human retina and a model of ganglion receptive '
           'field density in the visual field. Vision Res 47:2901. https://pmc.ncbi.nlm.nih.gov/articles/PMC2077907/',
    'K25': 'Kim Y.J. et al. (2025) HFseg1, human foveal retina (bioRxiv 10.1101/2025.04.05.647403): cone axons '
           '300-400 µm; its block holds pedicles and Henle fibres only.',
    'H': 'Measured here in HFseg1 seg-export-250805: the Henle fibre stubs of LM cones 504403158271061960, '
         '...271075016, ...273071776, ...273503104 (radius profile, course over their last 45-60 µm).',
}
SEED = 504403158274415827 % 2 ** 32
SIDES = 10
CENTRELINE_STEP_UM = 0.05

# Outer segment: slender, ~40 % narrower at the tip [B80]; 1.2-1.5 µm across the base [CS11, B80];
# rounded tip [M]. Its length is the eye's OCT (IS/OS to RPE), longer than histology's 25-45 µm.
OS_BASE_RADIUS_UM, OS_TIP_RADIUS_UM = 0.65, 0.4
OS_BASE_ROUNDING_UM = 0.3
# Connecting cilium 0.25 µm x 1 µm [CS11], at the rim of the segments' facing ends.
CILIUM_RADIUS_UM, CILIUM_GAP_UM = 0.125, 1.0
# Inner segment, outward from the ELM: myoid 8-14 µm, ~2 µm across; ellipsoid 16-21 µm, swollen
# (packed mitochondria) to 2.5-3 µm across at 0.5-1° [CS11, C11, Sc14]; it narrows to the cilium.
IS_LENGTH_UM, ELLIPSOID_LENGTH_UM = 32.0, 20.0
# (share of the ellipsoid's length from its apex, radius µm) [M] on those sizes.
IS_ELLIPSOID_PROFILE = ((0.0, 0.7), (0.07, 1.05), (0.3, 1.35), (0.65, 1.3), (1.0, 1.1))
MYOID_RADIUS_UM, ELM_RADIUS_UM, MYOID_ELM_TAPER_UM = 1.0, 0.85, 2.0
IS_APEX_ROUNDING_UM = 0.8
# The fibre between the ELM and a displaced soma: up to ~20 µm at the foveal centre, 0 by 1 mm [C11].
OUTER_FIBRE_RADIUS_UM, OUTER_FIBRE_TAPER_UM = 0.55, 1.5
# Soma: ovoid, nearly all nucleus, 6-7 µm long (secondary sources); 4.5 µm across (v5). Drawn [M] as a
# bead on the fibres, r = fibre + (R - fibre) (1 - |x / reach|^m)^q, blunter toward the segments and
# drawn out into the axon; (reach µm, m, q) per side put 7 µm of it above 30 % of its swell.
SOMA_LENGTH_UM, SOMA_RADIUS_UM = 7.0, 2.25
SOMA_OUTER, SOMA_INNER = (4.2, 2.2, 1.3), (5.2, 2.0, 1.6)
# Henle fibre [H], the block's other LM cones' stubs (45-60 µm each): radius 0.78-1.18 µm, swelling
# and narrowing by ~15 % over 8-20 µm; flaring into the pedicle over its last 4-6 µm; arriving from
# 1-7 µm deeper than its pedicle; wandering sideways 5-15 µm per 50 µm.
FIBRE_SWELL, FIBRE_SWELL_BAND_UM = 0.1, (7.0, 30.0)
FIBRE_FLARE_RADIUS_UM, FIBRE_FLARE_LENGTH_UM = 2.0, 6.0
FIBRE_INSIDE_PEDICLE_UM = 2.0
FIBRE_ELLIPTICITY = 0.08
FIBRE_WANDER_UM, FIBRE_WANDER_BAND_UM, FIBRE_WANDER_FADE_UM = 4.0, (20.0, 220.0), 25.0
FIBRE_DEPTH_WANDER_UM, FIBRE_DEPTH_WANDER_BAND_UM = 0.6, (20.0, 120.0)
# Course: up out of the soma's inner pole, a sharp bend, then nearly parallel to the ELM (a few
# degrees, up to ~6° [S12]) out to the pedicle, joining it from the side [CS11 via Webvision]. Depth
# knots: (share of the run from the soma, µm deeper than the fibre's start at the pedicle); the last
# 50 µm climb ~4.5 µm into the pedicle as the HFseg1 stubs do [H].
FIBRE_DEPTH_KNOTS = ((0.3, 3.0), (0.6, 3.6), (0.82, 4.5), (1.0, 0.0))
FIBRE_RISE_UM = 4.0
STACK_BOW_UM = 0.35
# Ring spacing: at most this, at most this share of the bend radius, and the radius changing by at
# most this much from ring to ring.
MAX_RING_STEP_UM, RING_STEP_PER_BEND, RADIUS_STEP_UM = 5.0, 0.3, 0.25
# ...and the profile straying from the chord between rings by at most this much.
SAGITTA_UM = 0.02
SEAM_RING_STEP_UM, SEAM_RING_GROWTH = 0.1, 0.6
# Dome rings, as shares of the dome's length out from its end ring to the pole. A seam's start close
# to the end ring, so the faces there lie along the profile and both parts' shading agrees.
SEAM_DOME_RINGS = (0.015, 0.05, 0.12, 0.25, 0.45, 0.7, 0.97)
FREE_DOME_RINGS = (0.2, 0.45, 0.7, 0.88, 0.97)
CILIUM_SIDES = 6
# Where the soma's part ends, as a share of its reach; a part's closing dome is this many radii long.
SEAM_REACH, SEAM_OVERLAP_PER_RADIUS = 0.8, 0.9
# Membrane relief [M], so the modelled parts read as segmented as the real stubs beside them: the
# HFseg1 Henle stubs, voxel re-surfaced as the pedicle is, are rough by ~20 nm rms at 0.5 µm and
# ~33 nm at 1 µm (distance from a quadric fitted over that radius, 2026-11-29 trial). Two octaves
# (wavelength µm, rms µm) of random plane waves, a function of position, so parts that meet share
# it, fitted to those two figures on the drawn facets; rings RELIEF_EDGE_UM apart along and round,
# two for the shorter wave (0.25 µm and a 0.5 µm wave cost 1.7x the triangles for the same figures).
RELIEF_OCTAVES, RELIEF_WAVES, RELIEF_EDGE_UM = ((0.66, 0.046), (1.0, 0.028)), 12, 0.33
# The chain cone's sizes: the constants above as they stand (factors of 1 multiply exactly).
CHAIN_SIZES = dict(soma=1.0, ellipsoid_length_um=ELLIPSOID_LENGTH_UM, inner_segment=1.0, outer_segment=1.0,
                   soma_deeper_um=0.0)


def varied_sizes(seed):
    """A neighbour cone's own sizes, each drawn inside its published range, so no two are copies."""
    rng = np.random.default_rng((seed, 1))
    return dict(soma=float(rng.uniform(0.9, 1.0)),  # 6.3-7 µm long (secondary sources)
                ellipsoid_length_um=float(rng.uniform(18.0, 21.0)),  # 16-21 [CS11, C11]; myoid 11-14 of 8-14
                inner_segment=float(rng.uniform(0.97, 1.12)),  # 2.6-3.0 µm across, 3.0 ± 0.4 at 1° [Sc14]
                outer_segment=float(rng.uniform(0.92, 1.15)),  # 1.2-1.5 µm across the base [CS11, B80]
                soma_deeper_um=float(rng.uniform(0.0, 8.0)))  # ELM to soma 11-19 µm of 0-20 [C11]


def wave(s, rng, band, amplitude, count=7):
    """A smooth wiggle that never repeats: `count` sines with wavelengths spread at random over
    `band` (µm), each weighted by its wavelength (longer swings larger), seeded phases, rms `amplitude`."""
    wavelengths = np.exp(rng.uniform(np.log(band[0]), np.log(band[1]), count))
    weights = wavelengths * rng.uniform(0.5, 1.5, count)
    phases = rng.uniform(0, 2 * np.pi, count)
    out = np.sin(2 * np.pi * np.asarray(s)[..., None] / wavelengths + phases) @ weights
    return out * amplitude / np.sqrt(0.5 * np.sum(weights ** 2))


def relief_field(seed):
    """Height (µm, outward) as a function of points (..., 3): per RELIEF_OCTAVES octave, RELIEF_WAVES
    plane waves of its wavelength in seeded directions and phases, scaled to its rms."""
    rng = np.random.default_rng((seed, 2))
    waves = []
    for wavelength, rms in RELIEF_OCTAVES:
        k = rng.normal(size=(RELIEF_WAVES, 3))
        k *= 2 * np.pi / wavelength / np.linalg.norm(k, axis=1, keepdims=True)
        waves.append((k, rng.uniform(0, 2 * np.pi, RELIEF_WAVES), rms * np.sqrt(2 / RELIEF_WAVES)))
    return lambda p: sum(np.cos(p @ k.T + phase).sum(-1) * a for k, phase, a in waves)


def transported_frames(points):
    """Unit tangents and normals along a dense polyline, the normal carried by parallel transport."""
    tangent = np.gradient(points, axis=0)
    tangent /= np.linalg.norm(tangent, axis=1, keepdims=True)
    normals = np.empty_like(points)
    n = np.cross(tangent[0], [1.0, 0.0, 0.0])
    for i, t in enumerate(tangent):
        n = n - t * n.dot(t)
        n /= np.linalg.norm(n)
        normals[i] = n
    return tangent, normals


class Centreline:
    """Arc length s (µm, 0 at the outer segment's tip) to point, tangent, normal and curvature."""

    def __init__(self, points):
        self.points = points
        self.s = np.concatenate([[0.0], np.cumsum(np.linalg.norm(np.diff(points, axis=0), axis=1))])
        self.tangent, self.normal = transported_frames(points)
        bend = np.linalg.norm(np.gradient(self.tangent, axis=0), axis=1) / np.gradient(self.s)
        self.curvature = np.maximum(bend, 1e-6)

    def at(self, s):
        i = np.clip(np.searchsorted(self.s, s) - 1, 0, len(self.s) - 2)
        f = ((s - self.s[i]) / (self.s[i + 1] - self.s[i]))[:, None]
        lerp = lambda a: a[i] * (1 - f) + a[i + 1] * f  # noqa: E731
        t = lerp(self.tangent)
        t /= np.linalg.norm(t, axis=1, keepdims=True)
        n = lerp(self.normal)
        n -= t * np.sum(n * t, axis=1, keepdims=True)
        n /= np.linalg.norm(n, axis=1, keepdims=True)
        return lerp(self.points), t, n, np.cross(t, n), lerp(self.curvature[:, None])[:, 0]


def closed_sweep(rings, first_apex, last_apex):
    """A closed surface through rings (n, sides, 3), each end fanned to its apex point."""
    n, sides, _ = rings.shape
    vertices = np.concatenate([rings.reshape(-1, 3), first_apex[None], last_apex[None]])
    j = np.arange(sides)
    a = (np.arange(n - 1)[:, None] * sides + j).ravel()
    b = (np.arange(n - 1)[:, None] * sides + (j + 1) % sides).ravel()
    quads = np.concatenate([np.stack([a, b + sides, b], 1), np.stack([a, a + sides, b + sides], 1)])
    first, last = n * sides, n * sides + 1
    caps = np.concatenate([np.stack([np.full(sides, first), j, (j + 1) % sides], 1),
                           np.stack([np.full(sides, last), (n - 1) * sides + (j + 1) % sides,
                                     (n - 1) * sides + j], 1)])
    return vertices, np.concatenate([quads, caps]).astype(np.int64)


def dome(u):
    """A quarter ellipse: 1 at u = 0, flat there, falling to 0 at u = 1."""
    return np.sqrt(np.clip(1 - np.clip(u, 0, 1) ** 2, 0, 1))


def stations(s0, s1, radius, curvature, seams, max_step=MAX_RING_STEP_UM):
    """Ring positions from s0 to s1, at most max_step apart, closer where the radius changes or curves
    or the line bends, and toward an end that is a seam (`seams`: start, end), so both parts' rings
    there agree."""
    out = [s0]
    while out[-1] < s1:
        s = np.array([out[-1] - 0.05, out[-1], out[-1] + 0.05])
        r = radius(s)
        slope, bulge = abs(r[2] - r[0]) / 0.1, abs(r[2] - 2 * r[1] + r[0]) / 0.0025
        step = min(max_step, RING_STEP_PER_BEND / curvature(s[1:2])[0], RADIUS_STEP_UM / max(slope, 1e-6),
                   np.sqrt(8 * SAGITTA_UM / max(bulge, 1e-9)))
        for end, graded in zip((s0, s1), seams):
            if graded:
                step = min(step, SEAM_RING_STEP_UM + SEAM_RING_GROWTH * abs(out[-1] - end))
        out.append(out[-1] + max(0.05, step))
    if s1 - out[-2] < 0.5 * (out[-1] - out[-2]) and len(out) > 2:
        out.pop(-2)
    return np.array(out[:-1] + [s1])


def swept_part(line, s0, s1, radius, shape, start_dome, end_dome, seams=(False, False), sides=SIDES, relief=None):
    """The part between s0 and s1: radius(s) times the angular `shape(s, angle)`, closed at each
    end by a dome of the given length. At a seam (`seams`: start, end) the dome reaches into the
    neighbour, whose own dome reaches back the same way. `relief` (relief_field's): its height added
    outward, fading to nothing at the poles, on rings at most RELIEF_EDGE_UM apart along and round."""
    lo, hi = s0 - start_dome, s1 + end_dome

    def envelope(s):
        return dome((s0 - s) / max(start_dome, 1e-9)) * (s <= s0) + dome((s - s1) / max(end_dome, 1e-9)) * (s >= s1) \
            + ((s > s0) & (s < s1))

    def r(s):
        return radius(s) * envelope(s)

    # Dome rings (share of the dome's length from the end ring), the pole last.
    first, last = (np.array(SEAM_DOME_RINGS if seam else FREE_DOME_RINGS) for seam in seams)
    max_step = MAX_RING_STEP_UM if relief is None else RELIEF_EDGE_UM
    body = stations(s0, s1, radius, lambda s: line.at(s)[4], seams, max_step)
    if relief is not None:
        sides = max(sides, int(np.ceil(2 * np.pi * np.median(radius(body)) / RELIEF_EDGE_UM)))
    s = np.concatenate([s0 - start_dome * first[::-1], body, s1 + end_dome * last])
    p, t, n, b, _ = line.at(s)
    angle = np.arange(sides) * 2 * np.pi / sides
    rr = r(s)[:, None] * shape(s[:, None], angle[None, :])
    out = np.cos(angle)[None, :, None] * n[:, None] + np.sin(angle)[None, :, None] * b[:, None]
    if relief is not None:
        rr = rr + relief(p[:, None] + rr[..., None] * out) * envelope(s)[:, None]
    rings = p[:, None] + rr[..., None] * out
    apex = line.at(np.array([lo, hi]))[0]
    return closed_sweep(rings, apex[0], apex[1])


def merged(pieces):
    vertices, faces, base = [], [], 0
    for v, f in pieces:
        vertices.append(v)
        faces.append(f + base)
        base += len(v)
    return np.concatenate(vertices), np.concatenate(faces)


def cone_parts(pedicle_start, heading, soma_axis_xy, soma_centre_z, z_isos, z_tip, fibre_radius,
               seed=SEED, sizes=CHAIN_SIZES, stub_climb_um=None, sides=SIDES, relief=True):
    """The modelled parts in the v2 frame (µm, Z deeper), and the numbers they were built from.
    pedicle_start: where the real cell ends, the pedicle's foveal end or the cut end of its real Henle
    stub (the fibre leaves it along `heading`, toward the soma); soma_axis_xy, soma_centre_z, z_isos,
    z_tip: the soma's axis and centre, the IS/OS junction and the outer segment's tip, all from the eye's
    OCT (bakeGanglionChain.py). stub_climb_um: None to join a pedicle (flaring into it); else the stub's
    end lies this much deeper than its pedicle and the fibre goes on into it at the stub's own radius.
    relief: the membrane relief (RELIEF_OCTAVES, from the seed) on every part but the cilium."""
    rng = np.random.default_rng(seed)
    soma_outer = (SOMA_OUTER[0] * sizes['soma'], *SOMA_OUTER[1:])
    soma_inner = (SOMA_INNER[0] * sizes['soma'], *SOMA_INNER[1:])
    os_base, os_tip = OS_BASE_RADIUS_UM * sizes['outer_segment'], OS_TIP_RADIUS_UM * sizes['outer_segment']
    on_stub = stub_climb_um is not None
    stack_top_z = soma_centre_z - soma_inner[0]
    z_elm = z_isos - IS_LENGTH_UM
    # The stack: straight down the soma's axis, bowed a little in one seeded direction.
    side = rng.normal(size=2)
    side /= np.linalg.norm(side)
    z = np.arange(z_tip, stack_top_z - 1e-9, -CENTRELINE_STEP_UM)
    bow = STACK_BOW_UM * np.sin(np.pi * (z_tip - z) / (z_tip - stack_top_z))
    stack = np.column_stack([soma_axis_xy[0] + bow * side[0], soma_axis_xy[1] + bow * side[1], z])
    # The fibre: from the soma's inner pole (leaving straight up) out to the pedicle (arriving along
    # -heading), a clamped cubic through the depth knots, then wandered sideways and in depth.
    start = np.array([*soma_axis_xy, stack_top_z])
    end = np.asarray(pedicle_start, float)
    span = end[:2] - start[:2]
    run = np.linalg.norm(span)
    across = np.array([-span[1], span[0]]) / run
    # A real stub already holds the last climb into its pedicle: the knots before it, less its depth.
    depth_knots = FIBRE_DEPTH_KNOTS if not on_stub else \
        [(f, d - stub_climb_um) for f, d in FIBRE_DEPTH_KNOTS[:-2]] + [FIBRE_DEPTH_KNOTS[-1]]
    u = np.array([0.0, 0.03 * run] + [k[0] * run for k in depth_knots])
    depth = np.array([stack_top_z, stack_top_z - FIBRE_RISE_UM] + [end[2] + k[1] for k in depth_knots])
    knots = np.column_stack([start[0] + span[0] * u / run, start[1] + span[1] * u / run, depth])
    chord = np.concatenate([[0.0], np.cumsum(np.linalg.norm(np.diff(knots, axis=0), axis=1))])
    leave = np.array([0.0, 0.0, -1.0]) * chord[-1]
    arrive = -np.asarray(heading, float) / np.linalg.norm(heading) * chord[-1]
    spline = CubicSpline(chord / chord[-1], knots, bc_type=((1, leave), (1, arrive)))
    fine = spline(np.linspace(0, 1, 20001))
    arc = np.concatenate([[0.0], np.cumsum(np.linalg.norm(np.diff(fine, axis=0), axis=1))])
    a = np.arange(0, arc[-1], CENTRELINE_STEP_UM)
    fibre = np.column_stack([np.interp(a, arc, fine[:, k]) for k in range(3)])
    # Wander fades in and out with zero slope, so the ends keep their tangents.
    edge = np.clip(np.minimum(a, arc[-1] - a) / FIBRE_WANDER_FADE_UM, 0, 1)
    fade = edge * edge * (3 - 2 * edge)
    fibre[:, :2] += (fade * wave(a, rng, FIBRE_WANDER_BAND_UM, FIBRE_WANDER_UM))[:, None] * across
    fibre[:, 2] += fade * wave(a, rng, FIBRE_DEPTH_WANDER_BAND_UM, FIBRE_DEPTH_WANDER_UM)
    # On into the pedicle along -heading.
    inside = end - np.asarray(heading) / np.linalg.norm(heading) * np.arange(CENTRELINE_STEP_UM,
                                                                             FIBRE_INSIDE_PEDICLE_UM + 1e-9,
                                                                             CENTRELINE_STEP_UM)[:, None]
    line = Centreline(np.concatenate([stack, fibre[1:], inside]))

    def s_of_z(zz):
        return z_tip - zz
    s_isos, s_elm = s_of_z(z_isos), s_of_z(z_elm)
    s_soma = s_of_z(soma_centre_z)
    s_soma_bottom, s_stack_top = s_of_z(soma_centre_z + SOMA_LENGTH_UM * sizes['soma'] / 2), s_of_z(stack_top_z)
    s_pedicle = line.s[len(stack) + len(fibre) - 2]
    s_end = line.s[-1]
    s_os_top = s_isos - CILIUM_GAP_UM / 2
    s_is_apex = s_isos + CILIUM_GAP_UM / 2
    ellipsoid_length, is_scale = sizes['ellipsoid_length_um'], sizes['inner_segment']

    # One radius profile from the inner segment's apex to the pedicle: monotone cubic through knots, so
    # every swelling and narrowing is smooth and none overshoots. Into a stub: no flare, no swell at the
    # join, so the radius meets the stub's.
    fibre_s = np.linspace(s_soma, s_pedicle, 400)
    swell = wave(fibre_s - s_soma, rng, FIBRE_SWELL_BAND_UM, FIBRE_SWELL)
    if on_stub:
        swell *= np.clip((s_pedicle - fibre_s) / FIBRE_FLARE_LENGTH_UM - 1, 0, 1)
        flare = np.zeros_like(fibre_s)
    else:
        flare = np.clip(1 - (s_pedicle - fibre_s) / FIBRE_FLARE_LENGTH_UM, 0, 1) ** 2
    end_radius = fibre_radius if on_stub else FIBRE_FLARE_RADIUS_UM
    fibre_r = fibre_radius * (1 + swell) * (1 - flare) + FIBRE_FLARE_RADIUS_UM * flare
    knots = [(s_is_apex + ellipsoid_length * f, r * is_scale) for f, r in IS_ELLIPSOID_PROFILE]
    knots += [(s_elm - MYOID_ELM_TAPER_UM, MYOID_RADIUS_UM * is_scale), (s_elm, ELM_RADIUS_UM * is_scale)]
    if s_soma - s_elm > 2 * OUTER_FIBRE_TAPER_UM:
        knots += [(s_elm + OUTER_FIBRE_TAPER_UM, OUTER_FIBRE_RADIUS_UM),
                  (max(s_soma - soma_outer[0], s_elm + OUTER_FIBRE_TAPER_UM + 0.2), OUTER_FIBRE_RADIUS_UM)]
    knots += list(zip(fibre_s, fibre_r)) + [(s_end, end_radius)]
    ks, kr = np.array(knots).T
    thread = PchipInterpolator(ks, kr, extrapolate=True)
    soma_radius = SOMA_RADIUS_UM * sizes['soma']

    def radius(s):
        s = np.asarray(s, float)
        reach, m, q = (np.where(s < s_soma, outer, inner) for outer, inner in zip(soma_outer, soma_inner))
        bead = np.clip(1 - np.abs((s - s_soma) / reach) ** m, 0, 1) ** q
        return thread(s) + np.maximum(soma_radius - thread(s), 0) * bead

    # Packed somata and inner segments are not round: two seeded low harmonics; the fibre a slowly
    # turning ellipse.
    h = rng.uniform(0, 2 * np.pi, 4)

    def shape(s, angle):
        on_fibre = np.clip((s - s_stack_top) / 4.0, 0, 1)
        stack_shape = 1 + 0.05 * np.cos(2 * angle + h[0]) + 0.03 * np.cos(3 * angle + h[1])
        fibre_shape = 1 + FIBRE_ELLIPTICITY * np.cos(2 * (angle - h[2] - s / 60.0))
        return stack_shape * (1 - on_fibre) + fibre_shape * on_fibre

    def round_shape(s, angle):
        return np.ones_like(s * angle)

    # Seams sit on the soma's flanks, both on the straight stack (a dome in a bend would poke out).
    seam_low = s_soma - SEAM_REACH * soma_outer[0]
    seam_high = s_soma + SEAM_REACH * soma_inner[0]
    ov_low = SEAM_OVERLAP_PER_RADIUS * float(radius(np.array([seam_low]))[0])
    ov_high = SEAM_OVERLAP_PER_RADIUS * float(radius(np.array([seam_high]))[0])
    field = relief_field(seed) if relief else None
    inner = swept_part(line, s_is_apex, seam_low, radius, shape, IS_APEX_ROUNDING_UM, ov_low, (False, True), sides,
                       field)
    soma = swept_part(line, seam_low, seam_high, radius, shape, ov_low, ov_high, (True, True), sides, field)
    fibre_part = swept_part(line, seam_high, s_end - end_radius, radius, shape, ov_high, end_radius, (True, False),
                            sides, field)

    def os_radius(s):
        s = np.asarray(s, float)
        return os_tip + (os_base - os_tip) * np.clip(s / s_os_top, 0, 1)
    outer = swept_part(line, os_tip, s_os_top - OS_BASE_ROUNDING_UM, os_radius, round_shape, os_tip,
                       OS_BASE_ROUNDING_UM, sides=sides, relief=field)
    # The cilium: a short rod across the gap at the rim, its ends buried in both segments.
    p, t, n, _, _ = line.at(np.array([s_os_top - 0.4, s_is_apex + 0.4]))
    offset = 0.55 * os_base * n[0]
    cilium_line = Centreline(np.linspace(p[0] + offset, p[1] + offset, 40))
    cilium = swept_part(cilium_line, 0.0, cilium_line.s[-1], lambda s: np.full_like(s, CILIUM_RADIUS_UM),
                        round_shape, CILIUM_RADIUS_UM, CILIUM_RADIUS_UM, sides=CILIUM_SIDES)
    numbers = dict(z_elm=z_elm, z_isos=z_isos, z_tip=z_tip, stack_top_z=stack_top_z,
                   outer_segment_len_um=float(s_os_top), inner_segment_len_um=float(s_elm - s_is_apex),
                   outer_fibre_len_um=float(max(s_soma_bottom - s_elm, 0.0)),
                   fibre_len_um=float(s_pedicle - s_stack_top), fibre_lateral_um=float(run))
    return {'coneFibre': fibre_part, 'coneSoma': soma, 'coneInnerSegment': inner,
            'coneOuterSegment': merged([outer, cilium])}, numbers
