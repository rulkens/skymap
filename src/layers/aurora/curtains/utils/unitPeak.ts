import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';

/** A line colour scaled so its brightest channel is 1: the intensity constant carries the level. */
export function unitPeak(rgb: readonly number[]): Vec3 {
  const peak = Math.max(...rgb);
  return [rgb[0]! / peak, rgb[1]! / peak, rgb[2]! / peak];
}
