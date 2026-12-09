import type { Vec2 } from '../../../packages/shared/src/@types/math/Vec2';
import type { Vec3 } from '../../../packages/shared/src/@types/math/Vec3';
import { cross3 } from '../../../packages/shared/src/utils/math/cross3';
import { dot3 } from '../../../src/utils/math/dot3';
import { SPLAT_SILHOUETTE_CONSTANTS } from './splatSilhouetteConstants';

const { SPLAT_UNBOUNDED, SPLAT_DISC_FLOOR, SPLAT_DEPTH_FLOOR } = SPLAT_SILHOUETTE_CONSTANTS;

/** `tangentInterval` in `lib/splatSilhouette.wesl`: one axis's slope interval, or lo > hi when nothing is in front. */
export function tangentInterval(
  cutSq: number,
  centerAcross: number,
  centerDepth: number,
  axisAcross: Readonly<Vec3>,
  axisDepth: Readonly<Vec3>,
): Vec2 {
  const dualAcross = centerAcross * centerAcross - cutSq * dot3(axisAcross, axisAcross);
  const dualCross = centerAcross * centerDepth - cutSq * dot3(axisAcross, axisDepth);
  const covDepth = dot3(axisDepth, axisDepth);
  const dualDepth = centerDepth * centerDepth - cutSq * covDepth;
  // A02² − A00·A22 as cutSq·(leverSq − areaSq): a difference of two squares, free of cancellation.
  const lever = axisAcross.map(
    (across, i) => centerDepth * across - centerAcross * axisDepth[i]!,
  ) as Vec3;
  const area = cross3(axisDepth, axisAcross);
  const leverSq = dot3(lever, lever);
  const areaSq = cutSq * dot3(area, area);
  if (leverSq - areaSq <= SPLAT_DISC_FLOOR * (leverSq + areaSq))
    return [-SPLAT_UNBOUNDED, SPLAT_UNBOUNDED];
  const root = Math.sqrt(cutSq * (leverSq - areaSq));
  const sign = dualCross >= 0 ? 1 : -1;
  const stable = dualCross + sign * root;
  const slopeSteady = dualAcross / stable;
  const sideSteady = centerAcross - slopeSteady * centerDepth;
  const frontSteady = sideSteady * sign > 0;
  let slopeSwept = 0;
  let sideSwept = 0;
  let frontSwept = false;
  if (Math.abs(dualDepth) > SPLAT_DEPTH_FLOOR * (centerDepth * centerDepth + cutSq * covDepth)) {
    slopeSwept = stable / dualDepth;
    sideSwept = centerAcross - slopeSwept * centerDepth;
    frontSwept = sideSwept * sign < 0;
  }
  if (frontSwept && frontSteady)
    return [Math.min(slopeSwept, slopeSteady), Math.max(slopeSwept, slopeSteady)];
  if (frontSteady)
    return sideSteady > 0 ? [slopeSteady, SPLAT_UNBOUNDED] : [-SPLAT_UNBOUNDED, slopeSteady];
  if (frontSwept)
    return sideSwept > 0 ? [slopeSwept, SPLAT_UNBOUNDED] : [-SPLAT_UNBOUNDED, slopeSwept];
  return [1, -1];
}
