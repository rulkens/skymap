/**
 * Property guard for `lib/splatSilhouette.wesl`'s footprint bound, on a TS
 * twin of its maths: for random ellipsoids and eyes, every point of the cut
 * ellipsoid inside the truncation sphere and in front of the camera plane
 * must project inside the bound. The twin cannot catch a shader edit; the
 * canvas diff does that. It pins the derivation (which tangent root is the
 * front one, the half-infinite side, the meet with the sphere).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

type Vec2 = [number, number];
type Vec3 = [number, number, number];
/** `SplatAxes` in the shader: the view axes through the inverse Cholesky factor; |axis|² is the variance along it. */
type SplatAxes = { right: Vec3; up: Vec3; forward: Vec3 };
/** Tangent-slope rectangle; `null` when nothing is in front of the camera plane. */
type Bound = { lo: Vec2; hi: Vec2 } | null;

const SHADER = readFileSync(
  join(process.cwd(), 'src/services/gpu/shaders/lib/splatSilhouette.wesl'),
  'utf-8',
);

/** The twin runs on the shader's own constants, read from its text, so the two cannot drift. */
function shaderConstant(name: string): number {
  const match = new RegExp(`const ${name}: f32 = ([0-9.e+-]+);`).exec(SHADER);
  if (!match) throw new Error(`splatSilhouette.wesl declares no ${name}`);
  return Number(match[1]);
}

const SPLAT_CUT = shaderConstant('SPLAT_CUT');
const UNBOUNDED = shaderConstant('SPLAT_UNBOUNDED');
const DISC_FLOOR = shaderConstant('SPLAT_DISC_FLOOR');
const DEPTH_FLOOR = shaderConstant('SPLAT_DEPTH_FLOOR');

function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

/** `tangentInterval` in the shader: one axis's slope interval, or lo > hi when nothing is in front. */
function tangentInterval(
  cutSq: number,
  centerAcross: number,
  centerDepth: number,
  axisAcross: Vec3,
  axisDepth: Vec3,
): Vec2 {
  const dualAcross = centerAcross * centerAcross - cutSq * dot(axisAcross, axisAcross);
  const dualCross = centerAcross * centerDepth - cutSq * dot(axisAcross, axisDepth);
  const covDepth = dot(axisDepth, axisDepth);
  const dualDepth = centerDepth * centerDepth - cutSq * covDepth;
  // A02² − A00·A22 as cutSq·(leverSq − areaSq): a difference of two squares, free of cancellation.
  const lever = axisAcross.map(
    (across, i) => centerDepth * across - centerAcross * axisDepth[i]!,
  ) as Vec3;
  const area = cross(axisDepth, axisAcross);
  const leverSq = dot(lever, lever);
  const areaSq = cutSq * dot(area, area);
  if (leverSq - areaSq <= DISC_FLOOR * (leverSq + areaSq)) return [-UNBOUNDED, UNBOUNDED];
  const root = Math.sqrt(cutSq * (leverSq - areaSq));
  const sign = dualCross >= 0 ? 1 : -1;
  const stable = dualCross + sign * root;
  const slopeSteady = dualAcross / stable;
  const sideSteady = centerAcross - slopeSteady * centerDepth;
  const frontSteady = sideSteady * sign > 0;
  let slopeSwept = 0;
  let sideSwept = 0;
  let frontSwept = false;
  if (Math.abs(dualDepth) > DEPTH_FLOOR * (centerDepth * centerDepth + cutSq * covDepth)) {
    slopeSwept = stable / dualDepth;
    sideSwept = centerAcross - slopeSwept * centerDepth;
    frontSwept = sideSwept * sign < 0;
  }
  if (frontSwept && frontSteady)
    return [Math.min(slopeSwept, slopeSteady), Math.max(slopeSwept, slopeSteady)];
  if (frontSteady) return sideSteady > 0 ? [slopeSteady, UNBOUNDED] : [-UNBOUNDED, slopeSteady];
  if (frontSwept) return sideSwept > 0 ? [slopeSwept, UNBOUNDED] : [-UNBOUNDED, slopeSwept];
  return [1, -1];
}

const UNIT_AXES: SplatAxes = { right: [1, 0, 0], up: [0, 1, 0], forward: [0, 0, 1] };

/**
 * `splatNdc`'s bound in the shader, before the frustum clamp and the padding.
 * `center` and `axes` are in boundRadius units, so the truncation sphere is
 * the unit axes' own ellipsoid, at `SPLAT_CUT` whatever the ellipsoid's cut.
 */
function splatBound(center: Vec3, axes: SplatAxes, cut: number): Bound {
  const [cx, cy, cz] = center;
  const lo: Vec2 = [-UNBOUNDED, -UNBOUNDED];
  const hi: Vec2 = [UNBOUNDED, UNBOUNDED];
  for (const [body, bodyCut] of [
    [axes, cut],
    [UNIT_AXES, SPLAT_CUT],
  ] as const) {
    const x = tangentInterval(bodyCut * bodyCut, cx, cz, body.right, body.forward);
    const y = tangentInterval(bodyCut * bodyCut, cy, cz, body.up, body.forward);
    lo[0] = Math.max(lo[0], x[0]);
    lo[1] = Math.max(lo[1], y[0]);
    hi[0] = Math.min(hi[0], x[1]);
    hi[1] = Math.min(hi[1], y[1]);
  }
  if (lo[0] > hi[0] || lo[1] > hi[1]) return null;
  return { lo, hi };
}

/** Mulberry32: the sweep must not change between runs. */
function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

function randomUnit(random: () => number): Vec3 {
  for (;;) {
    const v: Vec3 = [2 * random() - 1, 2 * random() - 1, 2 * random() - 1];
    const len = Math.hypot(...v);
    if (len > 0.1 && len <= 1) return [v[0] / len, v[1] / len, v[2] / len];
  }
}

/** Three orthonormal principal axes scaled by their sigmas: the columns of the ellipsoid's square root. */
function randomAxes(random: () => number): [Vec3, Vec3, Vec3] {
  const first = randomUnit(random);
  const helper = randomUnit(random);
  const rawSecond = cross(first, helper);
  const secondLen = Math.hypot(...rawSecond) || 1;
  const second: Vec3 = [
    rawSecond[0] / secondLen,
    rawSecond[1] / secondLen,
    rawSecond[2] / secondLen,
  ];
  const third = cross(first, second);
  const sigmas = [1, 10 ** (-2 * random()), 10 ** (-2 * random())];
  return [first, second, third].map((axis, i) => axis.map((v) => v * sigmas[i]!) as Vec3) as [
    Vec3,
    Vec3,
    Vec3,
  ];
}

/** Row i of a covariance square root is principal axis i, so view axis j maps to the axes' j-th components. */
function splatAxesOf(axes: [Vec3, Vec3, Vec3]): SplatAxes {
  const column = (j: number) => axes.map((axis) => axis[j]!) as Vec3;
  return { right: column(0), up: column(1), forward: column(2) };
}

/** `splatCutSq`'s bound in the shader on the largest variance: tr(Σ⁴)^(1/4). */
function largestVarianceBound(axes: SplatAxes): number {
  const list = [axes.right, axes.up, axes.forward];
  const covariance = list.map((a) => list.map((b) => dot(a, b)));
  const squared = covariance.map((row) =>
    [0, 1, 2].map((j) => row.reduce((sum, entry, k) => sum + entry * covariance[k]![j]!, 0)),
  );
  return Math.sqrt(Math.sqrt(squared.flat().reduce((sum, entry) => sum + entry * entry, 0)));
}

function contains(bound: Bound, slope: Vec2, slack: number): boolean {
  if (!bound) return false;
  return [0, 1].every((i) => {
    const pad = slack * (1 + Math.min(Math.abs(bound.lo[i]!), Math.abs(bound.hi[i]!)));
    return slope[i]! >= bound.lo[i]! - pad && slope[i]! <= bound.hi[i]! + pad;
  });
}

describe('splatSilhouette footprint bound (TS twin)', () => {
  it('contains every in-front point of the truncated cut ellipsoid, for random ellipsoids and eyes', () => {
    const random = seededRandom(20261207);
    const kinds = { culled: 0, closed: 0, halfOpen: 0 };
    let misses = 0;
    let onSphere = 0;
    for (let trial = 0; trial < 4000; trial++) {
      // The largest sigma is 1; a third of the trials store a smaller bound radius.
      const axes = randomAxes(random);
      const boundRadius = random() < 0.33 ? 0.4 + 0.6 * random() : 1;
      const inRadii = (v: Vec3): Vec3 => [
        v[0] / boundRadius,
        v[1] / boundRadius,
        v[2] / boundRadius,
      ];
      const { right, up, forward } = splatAxesOf(axes);
      const splatAxes = { right: inRadii(right), up: inRadii(up), forward: inRadii(forward) };
      // The adaptive cut only ever shrinks the ellipsoid's.
      const cut = SPLAT_CUT * (random() < 0.5 ? 1 : 0.1 + 0.9 * random());
      const direction = randomUnit(random);
      // From inside the ellipsoid out to 1000 sigmas.
      const distance = 10 ** (-1 + 4 * random());
      const center: Vec3 = [
        direction[0] * distance,
        direction[1] * distance,
        direction[2] * distance,
      ];
      const bound = splatBound(inRadii(center), splatAxes, cut);
      if (!bound) kinds.culled++;
      else {
        const halfOpen = [0, 1].some(
          (i) => (bound.lo[i] === -UNBOUNDED) !== (bound.hi[i] === UNBOUNDED),
        );
        const open = [...bound.lo, ...bound.hi].some((slope) => Math.abs(slope) === UNBOUNDED);
        if (halfOpen) kinds.halfOpen++;
        else if (!open) kinds.closed++;
      }
      for (let sample = 0; sample < 60; sample++) {
        // On the truncated body's surface: its edge is where a bound fails first.
        const unit = randomUnit(random);
        let offset = [0, 1, 2].map(
          (i) => cut * axes.reduce((sum, axis, j) => sum + axis[i]! * unit[j]!, 0),
        ) as Vec3;
        if (Math.hypot(...offset) > SPLAT_CUT * boundRadius) {
          // Past the sphere: take the sphere's own surface point, if the ellipsoid holds it.
          offset = [0, 1, 2].map((i) => SPLAT_CUT * boundRadius * unit[i]!) as Vec3;
          const whitened = axes.map((axis) => dot(axis, offset) / dot(axis, axis));
          if (Math.hypot(...whitened) > cut) continue;
          onSphere++;
        }
        const point: Vec3 = [center[0] + offset[0], center[1] + offset[1], center[2] + offset[2]];
        if (point[2] <= 1e-9 * distance) continue;
        if (!contains(bound, [point[0] / point[2], point[1] / point[2]], 1e-6)) misses++;
      }
    }
    expect(misses).toBe(0);
    expect(onSphere).toBeGreaterThan(1000);
    // The sweep must reach every outcome, the half-infinite straddlers included.
    expect(kinds.culled).toBeGreaterThan(100);
    expect(kinds.closed).toBeGreaterThan(100);
    expect(kinds.halfOpen).toBeGreaterThan(100);
  });

  it('bounds the largest variance from above, by 3^(1/4) at most', () => {
    const random = seededRandom(7);
    for (let trial = 0; trial < 500; trial++) {
      // randomAxes' largest sigma is 1, whatever the orientation.
      const bound = largestVarianceBound(splatAxesOf(randomAxes(random)));
      expect(bound).toBeGreaterThanOrEqual(1 - 1e-12);
      expect(bound).toBeLessThanOrEqual(3 ** 0.25 + 1e-12);
    }
  });

  it('is fullscreen only when both axis projections contain the eye', () => {
    const sphere: SplatAxes = { right: [1, 0, 0], up: [0, 1, 0], forward: [0, 0, 1] };
    expect(splatBound([0.5, 0, 0.5], sphere, 4.5)).toEqual({
      lo: [-UNBOUNDED, -UNBOUNDED],
      hi: [UNBOUNDED, UNBOUNDED],
    });
    // A thin pancake beside the eye, straddling the camera plane: a band, not the screen.
    const pancake: SplatAxes = { right: [1, 0, 0], up: [0, 0.01, 0], forward: [0, 0, 1] };
    const band = splatBound([0, 1, 0.5], pancake, 4.5);
    expect(band?.lo[0]).toBe(-UNBOUNDED);
    expect(band?.hi[0]).toBe(UNBOUNDED);
    expect(band?.lo[1]).toBeGreaterThan(0);
    expect(band?.hi[1]).toBe(UNBOUNDED);
  });
});
