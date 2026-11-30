import type { EyeFrame } from '../../../../src/@types/camera/pose/EyeFrame';
import type { Vec3 } from '../../../shared/src/@types/math/Vec3';

/** The point the turntable orbits and the ENU it turns in, in the root host's frame: the site's
 * own, or both carried across its surface by a pan. */
export type SitePivot = {
  readonly pointRootM: Vec3;
  readonly frame: EyeFrame;
};
