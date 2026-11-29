import type { Vec3 } from '../../../../shared/src/@types/math/Vec3';
import { FACING_FADE } from '../data/anatomy.constants';

/** 0 to 1: how fully a viewer at `cameraMm` sees an anchor at `at` whose visible side faces `normal`;
 * a smoothstep of the cosine between them, so a part turning away fades rather than pops. */
export function facingAlpha(
  at: Readonly<Vec3>,
  normal: Readonly<Vec3>,
  cameraMm: Readonly<Vec3>,
): number {
  // Scalars, not a vector: this runs per candidate per frame (a cell has hundreds).
  const x = cameraMm[0] - at[0];
  const y = cameraMm[1] - at[1];
  const z = cameraMm[2] - at[2];
  const length = Math.hypot(x, y, z);
  if (length === 0) return 0;
  const cosine = (x * normal[0] + y * normal[1] + z * normal[2]) / length;
  const [from, to] = FACING_FADE;
  const t = Math.min(1, Math.max(0, (cosine - from) / (to - from)));
  return t * t * (3 - 2 * t);
}
