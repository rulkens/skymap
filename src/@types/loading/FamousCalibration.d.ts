import type { Vec2 } from '../../../packages/shared/src/@types/math/Vec2';

/**
 * Per-image placement calibration for a famous-galaxy WebP thumbnail.
 *
 * All values describe the *final shipped WebP* in normalised image
 * coordinates so they are independent of atlas slot size or on-screen
 * scale.  When absent the render path falls back to catalog geometry,
 * which is the correct behaviour for the vast majority of entries.
 */
export type FamousCalibration = {
  /** Nucleus position normalised [0,1]^2 within the WebP (0.5, 0.5 = centre). */
  center: Vec2;
  /** Disk radius as a fraction of the image half-width. */
  diskRadiusFrac: number;
  /**
   * True when the shipped WebP was deprojected to face-on: it re-projects on
   * the galaxy's catalog plane (on-sky PA + inclination). An as-shot texture
   * already carries Earth's projection and renders face-on to the sky.
   */
  deprojected: boolean;
  /**
   * Angle of the disk's major axis in the WebP, degrees clockwise from +x, over
   * the full circle: it names the end of the axis that lies at the catalog PA.
   * Read for as-shot textures only. Absent in a sidecar built before it (reads 0).
   */
  majorAxisDeg?: number;
};
