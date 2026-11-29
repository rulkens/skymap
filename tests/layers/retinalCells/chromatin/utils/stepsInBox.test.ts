/**
 * chromatinDepthTo marches a sight line in voxel steps but only counts the ones inside the nucleus
 * mask, so stepsInBox narrows the march to those. Dropping a sample that lies inside changes the
 * depth and so which tiles draw; a range that grows with the camera's distance brings back the
 * march that cost 144 ms a frame with the camera half a millimetre out.
 */
import { expect, it } from 'vitest';
import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import { stepsInBox } from '../../../../../src/layers/retinalCells/chromatin/utils/stepsInBox';

const LO: Vec3 = [-2, -3, -1.5];
const HI: Vec3 = [3, 2, 2.5];
const STEP_UM = 0.1;
const DIAGONAL_STEPS = Math.hypot(5, 5, 4) / STEP_UM;

let seed = 11;
const random = () => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 2 ** 32;
const direction = (): Vec3 => {
  const d = [random() - 0.5, random() - 0.5, random() - 0.5];
  const n = Math.hypot(d[0]!, d[1]!, d[2]!);
  return [d[0]! / n, d[1]! / n, d[2]! / n];
};

it.each([1, 10, 100, 1e4, 1e6])(
  'keeps every sample inside the box, and no more than its diagonal, from %d µm out',
  (distanceUm) => {
    for (let line = 0; line < 20; line++) {
      const to: Vec3 = [LO[0] + 5 * random(), LO[1] + 5 * random(), LO[2] + 4 * random()];
      const d = direction();
      const from: Vec3 = [
        to[0] + d[0] * distanceUm,
        to[1] + d[1] * distanceUm,
        to[2] + d[2] * distanceUm,
      ];
      const steps = Math.ceil(distanceUm / STEP_UM);
      const [first, last] = stepsInBox(from, to, steps, LO, HI);
      expect(last - first + 1).toBeLessThanOrEqual(DIAGONAL_STEPS + 4);
      // `to` lies in the (convex) box, so every inside sample is within the line's last diagonal.
      for (let s = Math.max(0, steps - Math.ceil(2 * DIAGONAL_STEPS)); s < steps; s++) {
        const f = (s + 0.5) / steps;
        const p = [0, 1, 2].map((a) => from[a]! + (to[a]! - from[a]!) * f);
        const inside = p.every((v, a) => v >= LO[a]! && v <= HI[a]!);
        if (inside) expect(s >= first && s <= last).toBe(true);
      }
    }
  },
);

it('keeps nothing of a line that misses the box', () => {
  const [first, last] = stepsInBox([10, 10, 0], [10, -10, 0], 200, LO, HI);
  expect(last).toBeLessThan(first);
});
