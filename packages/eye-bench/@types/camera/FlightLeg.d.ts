import type { BenchPose } from './BenchPose';

/** One leg of a flight, interpolated in the body arm's channels: they spell any camera, so a
 * flight never changes arm midway and a gesture can take it over at any frame. */
export type FlightLeg = { readonly from: BenchPose; readonly to: BenchPose };
