import type { FlightLeg } from './FlightLeg';

/** A focus move in flight, leg after leg: the frame loop advances it, any gesture drops it. */
export type CameraFlight = {
  readonly legs: readonly FlightLeg[];
  /** Each leg's time: the app's focus move, or none for a leg that would only stand still. */
  readonly legMs: readonly number[];
  readonly elapsedMs: number;
};
