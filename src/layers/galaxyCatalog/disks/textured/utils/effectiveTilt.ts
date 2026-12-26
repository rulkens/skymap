/**
 * effectiveTilt — pure placement-math for the tilt (PA + axis ratio) a
 * famous-galaxy thumbnail should render with.
 *
 * A shipped WebP may have been deprojected to face-on (so the catalog's
 * measured inclination doesn't apply to it) or be as shot — this helper
 * picks which of the two regimes the calibration selects. It is deliberately pure (no GPU,
 * no state) so it can be unit-tested exactly and reused from the
 * textured-disk subsystem without dragging in renderer plumbing.
 */

import type { FamousCalibration } from '../../../../../@types/loading/FamousCalibration';

/**
 * Effective tilt (PA + axis ratio) the disk should render with.
 *
 * The catalog owns the on-sky orientation; the calibration picks the regime:
 *   - deprojected WebP: the image was warped to face-on with its major axis
 *     along +x, so it takes the catalog's on-sky PA + inclination, as the
 *     procedural and uncalibrated paths do.
 *   - as-shot WebP: the image already carries the inclination, so the quad
 *     faces the sky (axisRatio 1).  A quad's PA is where image +x lands, so it
 *     is turned until the image's major axis lies at the catalog PA.
 */
export function effectiveTilt(
  calibration: FamousCalibration,
  catalogAxisRatio: number,
  catalogPaDeg: number,
): { positionAngleDeg: number; axisRatio: number } {
  if (calibration.deprojected) {
    return { positionAngleDeg: catalogPaDeg, axisRatio: catalogAxisRatio };
  }
  return { positionAngleDeg: catalogPaDeg + (calibration.majorAxisDeg ?? 0), axisRatio: 1 };
}
