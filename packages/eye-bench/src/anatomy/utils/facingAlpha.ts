import type { Vec3 } from '../../../../shared/src/@types/math/Vec3';
import { FACING_FADE } from '../data/anatomy.constants';

/** 0 to 1: how fully a viewer at `cameraMm` sees an anchor at `at` whose visible side faces `normal`;
 * a smoothstep of the cosine between them, so a part turning away fades rather than pops. */
export function facingAlpha(
  at: Readonly<Vec3>,
  normal: Readonly<Vec3>,
  cameraMm: Readonly<Vec3>,
): number {
  const toCamera = [cameraMm[0] - at[0], cameraMm[1] - at[1], cameraMm[2] - at[2]];
  const length = Math.hypot(toCamera[0]!, toCamera[1]!, toCamera[2]!);
  if (length === 0) return 0;
  const cosine =
    (toCamera[0]! * normal[0] + toCamera[1]! * normal[1] + toCamera[2]! * normal[2]) / length;
  const [from, to] = FACING_FADE;
  const t = Math.min(1, Math.max(0, (cosine - from) / (to - from)));
  return t * t * (3 - 2 * t);
}
