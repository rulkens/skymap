"""nerveSheathChart.py: the optic nerve's sheath as a surface, and the map chart that textures it.

The surface comes from the cage rings whole_eye.py writes (<blend>-nerve.json): (m, psi), m the
arc length along the rings from the nerve's foot (negative out over the globe), psi the ring angle.
The chart is a function of position alone, as the sclera's disc is: about one straight axis inside
the nerve, u = angle round it / 2 pi + 0.5 and v from t - rho (t along the axis, rho off it), which
runs out over the globe round the foot as it runs down the tube, so one map covers both.
eye_reference.py and eye/nerveSheath.wesl compute the same from the map's sidecar.
"""
import math

import numpy as np

ALONG_STEP_MM = 0.012
AROUND_SAMPLES = 2048
# The axis is fitted so the nerve's centre line stays as near it as the bend allows (max off-axis
# distance over the local radius); the chart's u squeezes on the side the axis passes nearest.
AXIS_SEARCH_MM = (1.5, 0.5, 0.15)
AXIS_SEARCH_TRIES = 3000
MAP_MARGIN_MM = 0.5


def unit(v):
    return v / np.linalg.norm(v, axis=-1, keepdims=True)


class Sheath:
    def __init__(self, sidecar):
        rings = np.array(sidecar['rings_mm'], float)
        foot = sidecar['globe_rings'] - 1
        # Each ring round to AROUND_SAMPLES by its Fourier series: exact for the nerve's circles.
        n = rings.shape[1]
        rings = np.fft.irfft(np.fft.rfft(rings, axis=1), n=AROUND_SAMPLES, axis=1) * (AROUND_SAMPLES / n)
        steps = np.linalg.norm(np.diff(rings, axis=0), axis=2).mean(axis=1)
        knots = np.r_[0, np.cumsum(steps)]
        self.knots = knots - knots[foot]
        self.m = np.arange(self.knots[0], self.knots[-1], ALONG_STEP_MM)
        self.table = hermite(rings, self.knots, self.m).astype(np.float32)
        centres = rings.mean(axis=1)
        self.radius = np.interp(self.m, self.knots, np.linalg.norm(rings - centres[:, None], axis=2).mean(axis=1))
        self.psi_toward = lambda direction: around_angle(rings[foot], centres[foot], centres[foot] + direction)
        # One orientation holds over the whole (m, psi) sheet: take it where the tube is plainly a tube.
        self.facing = 1.0
        probe = self.knots[-1] / 2
        self.facing = float(np.sign(self.normal(probe, 0.0) @ (self.at(probe, 0.0) - self.at(probe, math.pi))))
        self.fit_axis(centres[foot:], np.linalg.norm(rings[foot:] - centres[foot:, None], axis=2).mean(axis=1))

    def fit_axis(self, centres, radii):
        """The line through the foot's and the cut end's centres, each moved in its cross-section,
        that keeps max(off-axis distance / radius) along the nerve smallest; then a random search."""
        rng = np.random.default_rng(0)
        a0 = unit(centres[-1] - centres[0])
        e1 = unit(np.cross(a0, [0.0, 1.0, 0.0]))
        e2 = np.cross(a0, e1)

        def worst(offsets):
            p0 = centres[0] + offsets[0] * e1 + offsets[1] * e2
            p1 = centres[-1] + offsets[2] * e1 + offsets[3] * e2
            a = unit(p1 - p0)
            d = centres - p0
            off = np.linalg.norm(d - np.outer(d @ a, a), axis=1)
            return float((off / radii).max())

        best = np.zeros(4)
        score = worst(best)
        for reach in AXIS_SEARCH_MM:
            for trial in best + rng.uniform(-reach, reach, (AXIS_SEARCH_TRIES, 4)):
                s = worst(trial)
                if s < score:
                    best, score = trial, s
        self.origin = centres[0] + best[0] * e1 + best[1] * e2
        self.axis = unit(centres[-1] + best[2] * e1 + best[3] * e2 - self.origin)
        # u = 0.5 faces eye +x (nasal), so the seam at u = 0 lies on the temporal side.
        self.ref = unit(np.array([1.0, 0.0, 0.0]) - self.axis[0] * self.axis)
        print(f'sheath chart axis: centre line off it by up to {score:.2f} of the radius')
        _, v = self.chart(self.table.reshape(-1, 3))
        self.v_range = (float(v.min()) - MAP_MARGIN_MM, float(v.max()) + MAP_MARGIN_MM)

    def chart(self, points):
        """(angle round the axis, t - rho) per point (N x 3)."""
        d = points - self.origin
        t = d @ self.axis
        q = d - t[:, None] * self.axis
        theta = np.arctan2(q @ np.cross(self.axis, self.ref), q @ self.ref)
        return theta, t - np.linalg.norm(q, axis=1)

    def pixel(self, points, width, height):
        """Map pixel coordinates (x right, y down; x may run past the seam, the caller wraps)."""
        theta, v = self.chart(np.asarray(points, float).reshape(-1, 3))
        x = (theta / (2 * math.pi) + 0.5) * width
        y = (v - self.v_range[0]) / (self.v_range[1] - self.v_range[0]) * height
        return x, y

    def at(self, m, psi):
        """Surface points for arrays m (mm) and psi (rad), bilinear in the table."""
        m, psi = np.broadcast_arrays(np.asarray(m, float), np.asarray(psi, float))
        fi = np.clip((m - self.m[0]) / ALONG_STEP_MM, 0, len(self.m) - 1.001)
        fj = (psi / (2 * math.pi) % 1.0) * AROUND_SAMPLES
        i, j = fi.astype(int), fj.astype(int) % AROUND_SAMPLES
        a, b = (fi - i)[..., None], (fj - np.floor(fj))[..., None]
        j1 = (j + 1) % AROUND_SAMPLES
        t = self.table
        return (t[i, j] * (1 - b) + t[i, j1] * b) * (1 - a) + (t[i + 1, j] * (1 - b) + t[i + 1, j1] * b) * a

    def normal(self, m, psi):
        """Outward unit normals at (m, psi)."""
        e = 0.02
        along = self.at(np.asarray(m) + e, psi) - self.at(np.asarray(m) - e, psi)
        around = self.at(m, np.asarray(psi) + e / 3.0) - self.at(m, np.asarray(psi) - e / 3.0)
        return self.facing * unit(np.cross(around, along))

    def radius_at(self, m):
        return np.interp(m, self.m, self.radius)

    def texels(self, width, height):
        """Per map texel: the surface point it shows (m, psi, eye-frame mm), from the table binned
        into the map; texels the table misses take their nearest hit. Also the worst spread of m
        within one texel, which stays small unless the chart folds."""
        x, y = self.pixel(self.table.reshape(-1, 3), width, height)
        ix, iy = np.floor(x).astype(int) % width, np.clip(np.floor(y).astype(int), 0, height - 1)
        flat = iy * width + ix
        m = np.repeat(self.m, AROUND_SAMPLES)
        psi = np.tile(np.arange(AROUND_SAMPLES) * 2 * math.pi / AROUND_SAMPLES, len(self.m))
        count = np.bincount(flat, minlength=width * height).astype(float)
        hit = count > 0
        mean = lambda values: np.bincount(flat, values, width * height)[hit] / count[hit]
        lo = np.full(width * height, np.inf)
        hi = np.full(width * height, -np.inf)
        np.minimum.at(lo, flat, m)
        np.maximum.at(hi, flat, m)
        fields = np.zeros((width * height, 3))
        fields[hit, 0] = mean(m)
        fields[hit, 1] = mean(np.cos(psi))
        fields[hit, 2] = mean(np.sin(psi))
        fields = fill_nearest(fields.reshape(height, width, 3), hit.reshape(height, width))
        m, psi = fields[..., 0], np.arctan2(fields[..., 2], fields[..., 1])
        return m, psi, float((hi - lo)[hit].max())


def hermite(rings, knots, m):
    """Cubic Hermite through the rings along m, Catmull-Rom slopes on the uneven knots."""
    slopes = np.gradient(rings, knots, axis=0)
    i = np.clip(np.searchsorted(knots, m) - 1, 0, len(knots) - 2)
    h = (knots[i + 1] - knots[i])[:, None, None]
    t = ((m - knots[i]) / h[:, 0, 0])[:, None, None]
    return (rings[i] * (2 * t**3 - 3 * t**2 + 1) + h * slopes[i] * (t**3 - 2 * t**2 + t)
            + rings[i + 1] * (3 * t**2 - 2 * t**3) + h * slopes[i + 1] * (t**3 - t**2))


def around_angle(ring, centre, point):
    """psi of the ring vertex nearest the direction of `point` from the ring's centre."""
    k = int(np.argmax(unit(ring - centre) @ unit(np.asarray(point, float) - centre)))
    return 2 * math.pi * k / len(ring)


def fill_nearest(field, known):
    """Unknown texels take a known neighbour's value, growing out a texel per pass (u wraps)."""
    field, known = field.copy(), known.copy()
    while not known.all():
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            shifted_known = np.roll(known, (dy, dx), axis=(0, 1))
            shifted = np.roll(field, (dy, dx), axis=(0, 1))
            take = ~known & shifted_known
            field[take] = shifted[take]
            known |= take
    return field
