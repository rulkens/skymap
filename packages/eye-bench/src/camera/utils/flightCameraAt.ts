import { easeOutCubic } from '../../../../../src/utils/math/easeOutCubic';
import type { BenchCamera } from '../../../@types/camera/BenchCamera';
import type { CameraFlight } from '../../../@types/camera/CameraFlight';
import { legCameraAt } from './legCameraAt';

/** The camera `elapsedMs` into a flight: each leg eased as the app's focus move (its
 * `EASED_FOCUS_EASE`), a leg with no time skipped; past the end, the last leg's end. */
export function flightCameraAt({ legs, legMs }: CameraFlight, elapsedMs: number): BenchCamera {
  let left = elapsedMs;
  for (let i = 0; i < legs.length; i++) {
    const ms = legMs[i]!;
    if (left < ms) return legCameraAt(legs[i]!, easeOutCubic(left / ms));
    left -= ms;
  }
  return legCameraAt(legs[legs.length - 1]!, 1);
}
