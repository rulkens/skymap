/**
 * Property guard for `lib/splatSilhouette.wesl`'s footprint bound, on the TS
 * twin of its maths in `tests/helpers/splatSilhouette/`: for random ellipsoids
 * and eyes, every point of the cut ellipsoid inside the truncation sphere and
 * in front of the camera plane must project inside the bound. The twin cannot
 * catch a shader edit; the canvas diff does that. It pins the derivation (which
 * tangent root is the front one, the half-infinite side, the meet with the
 * sphere).
 */
import { describe, expect, it } from 'vitest';

import type { Vec2 } from '../../../../packages/shared/src/@types/math/Vec2';
import type { Vec3 } from '../../../../packages/shared/src/@types/math/Vec3';
import { normalize3 } from '../../../../packages/shared/src/utils/math/normalize3';
import { mulberry32 } from '../../../../packages/shared/src/utils/random/mulberry32';
import { addVec3 } from '../../../../src/utils/math/addVec3';
import { dot3 } from '../../../../src/utils/math/dot3';
import { uniformInSphere } from '../../../../src/utils/random/uniformInSphere';
import type { SplatAxes } from '../../../helpers/splatSilhouette/@types/SplatAxes';
import type { SplatSlopeBound } from '../../../helpers/splatSilhouette/@types/SplatSlopeBound';
import { largestVarianceBound } from '../../../helpers/splatSilhouette/largestVarianceBound';
import { randomPrincipalAxes } from '../../../helpers/splatSilhouette/randomPrincipalAxes';
import { splatAxesOf } from '../../../helpers/splatSilhouette/splatAxesOf';
import { splatBound } from '../../../helpers/splatSilhouette/splatBound';
import { SPLAT_SILHOUETTE_CONSTANTS } from '../../../helpers/splatSilhouette/splatSilhouetteConstants';

const { SPLAT_CUT, SPLAT_UNBOUNDED: UNBOUNDED } = SPLAT_SILHOUETTE_CONSTANTS;

function contains(bound: SplatSlopeBound, slope: Vec2, slack: number): boolean {
  if (!bound) return false;
  return [0, 1].every((i) => {
    const pad = slack * (1 + Math.min(Math.abs(bound.lo[i]!), Math.abs(bound.hi[i]!)));
    return slope[i]! >= bound.lo[i]! - pad && slope[i]! <= bound.hi[i]! + pad;
  });
}

describe('splatSilhouette footprint bound (TS twin)', () => {
  it('contains every in-front point of the truncated cut ellipsoid, for random ellipsoids and eyes', () => {
    const random = mulberry32(20261207);
    const kinds = { culled: 0, closed: 0, halfOpen: 0 };
    let misses = 0;
    let onSphere = 0;
    for (let trial = 0; trial < 4000; trial++) {
      // The largest sigma is 1; a third of the trials store a smaller bound radius.
      const axes = randomPrincipalAxes(random);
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
      const direction = normalize3(uniformInSphere(random));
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
        const unit = normalize3(uniformInSphere(random));
        let offset = [0, 1, 2].map(
          (i) => cut * axes.reduce((sum, axis, j) => sum + axis[i]! * unit[j]!, 0),
        ) as Vec3;
        if (Math.hypot(...offset) > SPLAT_CUT * boundRadius) {
          // Past the sphere: take the sphere's own surface point, if the ellipsoid holds it.
          offset = [0, 1, 2].map((i) => SPLAT_CUT * boundRadius * unit[i]!) as Vec3;
          const whitened = axes.map((axis) => dot3(axis, offset) / dot3(axis, axis));
          if (Math.hypot(...whitened) > cut) continue;
          onSphere++;
        }
        const point = addVec3(center, offset);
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
    const random = mulberry32(7);
    for (let trial = 0; trial < 500; trial++) {
      // randomPrincipalAxes' largest sigma is 1, whatever the orientation.
      const bound = largestVarianceBound(splatAxesOf(randomPrincipalAxes(random)));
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
