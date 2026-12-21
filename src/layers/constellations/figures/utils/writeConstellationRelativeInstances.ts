import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import type { ConstellationInstanceSet } from '../@types/ConstellationInstanceSet';
import { FLOATS_PER_SEGMENT } from '../data/constellationSegmentFloats.constants';

/**
 * Fill `set.relative` with every endpoint as `pos - camPos`; only the two xyz triples move, the
 * apparent-magnitude slots (floats 3 and 7 of each segment) copy through. Paired with the
 * caller's f64-rebased view-projection, so the f32 shader multiply stays well-conditioned on
 * close approach.
 */
export function writeConstellationRelativeInstances(
  set: ConstellationInstanceSet,
  camPos: Readonly<Vec3>,
): void {
  const { data: abs, relative: rel } = set;
  const [cx, cy, cz] = camPos;
  for (let o = 0; o < abs.length; o += FLOATS_PER_SEGMENT) {
    rel[o] = abs[o]! - cx;
    rel[o + 1] = abs[o + 1]! - cy;
    rel[o + 2] = abs[o + 2]! - cz;
    rel[o + 3] = abs[o + 3]!;
    rel[o + 4] = abs[o + 4]! - cx;
    rel[o + 5] = abs[o + 5]! - cy;
    rel[o + 6] = abs[o + 6]! - cz;
    rel[o + 7] = abs[o + 7]!;
  }
}
