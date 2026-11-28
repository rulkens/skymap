import { smootherstep } from '../../../../../src/utils/math/smootherstep';
import type { BenchCamera } from '../../../@types/camera/BenchCamera';
import type { CameraFlight } from '../../../@types/camera/CameraFlight';
import { legCameraAt } from './legCameraAt';

/** The camera `elapsedMs` into a flight. One ease runs over the whole flight, in and out, and each
 * leg takes its length's share of it, so the legs join at speed, with no stop between them; past
 * the end, the last leg's end. */
export function flightCameraAt(flight: CameraFlight, elapsedMs: number): BenchCamera {
  const { legs, legLengths, durationMs } = flight;
  const total = legLengths.reduce((sum, length) => sum + length, 0);
  let left = smootherstep(durationMs === 0 ? 1 : elapsedMs / durationMs) * total;
  for (let i = 0; i < legs.length; i++) {
    const length = legLengths[i]!;
    if (left < length) return legCameraAt(legs[i]!, left / length);
    left -= length;
  }
  return legCameraAt(legs[legs.length - 1]!, 1);
}
