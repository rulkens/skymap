import type { Vec3 } from '../../../../packages/shared/src/@types/math/Vec3';

/**
 * ViewPose — spherical camera coordinates: azimuth, elevation, and distance
 * from the orbit target (the scene origin when `target` is absent, which is
 * how the reference-galaxy views are authored).
 */

export type ViewPose = {
  readonly az: number;
  readonly el: number;
  readonly dist: number;
  readonly target?: Vec3;
};
