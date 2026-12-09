import type { Vec3 } from '../../../packages/shared/src/@types/math/Vec3';
import type { SplatAxes } from './@types/SplatAxes';

/** Row i of a covariance square root is principal axis i, so view axis j maps to the axes' j-th components. */
export function splatAxesOf(principalAxes: [Vec3, Vec3, Vec3]): SplatAxes {
  const column = (j: number) => principalAxes.map((axis) => axis[j]!) as Vec3;
  return { right: column(0), up: column(1), forward: column(2) };
}
