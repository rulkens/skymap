import type { SitePose } from '../../../../src/@types/camera/pose/SitePose';
import type { Vec3 } from '../../../shared/src/@types/math/Vec3';

/** The site turntable's pose with the bench's pan: the app's four numbers, so every app pose is an
 * unpanned bench pose, plus the pivot slid free of the site point. */
export type BenchSitePose = SitePose & {
  /** The pivot's offset from the site point, metres: east and north along its surface (an arc on a
   * bowl), then up off it; absent is none. */
  readonly panM?: Vec3;
};
