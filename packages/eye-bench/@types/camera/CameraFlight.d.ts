import type { FlightLeg } from './FlightLeg';

/** A focus move in flight: one eased move along its legs. The frame loop advances it, any gesture
 * drops it. */
export type CameraFlight = {
  readonly legs: readonly FlightLeg[];
  /** Each leg's length (`legLength`): its share of the flight's time. */
  readonly legLengths: readonly number[];
  readonly durationMs: number;
  readonly elapsedMs: number;
};
