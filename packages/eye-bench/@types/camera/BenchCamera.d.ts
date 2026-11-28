import type { BenchPose } from './BenchPose';
import type { BenchSitePose } from './BenchSitePose';

/** The camera as the arm that holds it: the body arm's orbit round the eye, or the site arm's
 * turntable round a site (the app's `FramedCameraPose`, two rungs of it). */
export type BenchCamera =
  | { readonly arm: 'body'; readonly pose: BenchPose }
  | { readonly arm: 'site'; readonly pose: BenchSitePose };
