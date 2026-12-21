import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import type { ConstellationInstanceSet } from '../@types/ConstellationInstanceSet';

/**
 * Fill `set.relativeA` and `set.relativeB` with every endpoint as `pos - camPos`; the apparent
 * magnitudes need no copy (they ride their own columns). Paired with the caller's f64-rebased
 * view-projection, so the f32 shader multiply stays well-conditioned on close approach.
 */
export function writeConstellationRelativeInstances(
  set: ConstellationInstanceSet,
  camPos: Readonly<Vec3>,
): void {
  const { aWorld, bWorld, relativeA, relativeB } = set;
  for (let o = 0; o < aWorld.length; o += 3) {
    for (let k = 0; k < 3; k++) {
      relativeA[o + k] = aWorld[o + k]! - camPos[k]!;
      relativeB[o + k] = bWorld[o + k]! - camPos[k]!;
    }
  }
}
