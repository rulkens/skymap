import type { BenchPose } from './BenchPose';
import type { BenchSitePose } from './BenchSitePose';

/** One leg of a flight, interpolated in one arm's own channels (the app's clip segment, whose
 * endpoints name the frame they are read in). */
export type FlightLeg =
  | { readonly arm: 'body'; readonly from: BenchPose; readonly to: BenchPose }
  | { readonly arm: 'site'; readonly from: BenchSitePose; readonly to: BenchSitePose };
