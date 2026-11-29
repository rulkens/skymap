import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';

const NONE = [0, -1] as const;

/** The first and last of `steps` samples along `from`→`to` (sample s at (s + 0.5) / steps of the
 * way) that can lie in the box `lo`..`hi`, with a sample's slack each side for rounding; first past
 * last when none can. Clips the line to the box slab by slab, so its cost is fixed. */
export function stepsInBox(
  from: Vec3,
  to: Vec3,
  steps: number,
  lo: Vec3,
  hi: Vec3,
): readonly [number, number] {
  let enter = 0;
  let leave = 1;
  for (let a = 0; a < 3; a++) {
    const d = to[a]! - from[a]!;
    if (d === 0) {
      if (from[a]! < lo[a]! || from[a]! > hi[a]!) return NONE;
      continue;
    }
    const atLo = (lo[a]! - from[a]!) / d;
    const atHi = (hi[a]! - from[a]!) / d;
    enter = Math.max(enter, Math.min(atLo, atHi));
    leave = Math.min(leave, Math.max(atLo, atHi));
  }
  if (enter > leave) return NONE;
  return [
    Math.max(0, Math.floor(enter * steps - 0.5) - 1),
    Math.min(steps - 1, Math.ceil(leave * steps - 0.5) + 1),
  ];
}
