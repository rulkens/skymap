import type { SitePose } from '../../../../src/@types/camera/pose/SitePose';
import type { Vec2 } from '../../../shared/src/@types/math/Vec2';

/** The site turntable's pose with the bench's pan: the app's four numbers, so every app pose is an
 * unpanned bench pose, plus the pivot slid across the site's ground. */
export type BenchSitePose = SitePose & {
  /** The pivot's offset from the site point, east and north metres along its ground (an arc on a
   * bowl); absent is none. */
  readonly panM?: Vec2;
};
