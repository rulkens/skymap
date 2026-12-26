/**
 * deriveFamousCalibration — source-px disk annotation → normalised runtime
 * calibration for the final shipped WebP.
 *
 * The curator annotates galaxy disks in SOURCE-image pixels (before any crop
 * or rotation is applied).  The export pipeline crops a square region from
 * the source, optionally at a rotation angle.  This function maps the source-px
 * disk geometry into the coordinate frame of the final WebP so the renderer
 * can overlay the disk overlay without knowing anything about the crop.
 *
 * The calibration describes only the disk as it lies within the WebP:
 * nucleus `center`, `diskRadiusFrac`, `majorAxisDeg` and the `deprojected`
 * flag.  The on-sky orientation is owned by the catalog (PA + inclination).
 *
 * Geometry summary (all in y-down screen coordinates):
 *
 *   1. Translate disk.centerPx relative to the crop centre.
 *   2. Apply R(-rotationDeg) — the same inverse-rotation the crop extractor
 *      uses (see cropExtract.ts lines 77-84) — to get local crop-frame coords.
 *   3. Normalise to [0,1]^2 within the square crop rect.
 *   4. Map radiusPx to a fraction of the final image half-width.
 *
 * The rotation matrix R(-θ) for angle θ = rotationDeg (y-down, clockwise):
 *   x' =  dx·cos θ + dy·sin θ
 *   y' = -dx·sin θ + dy·cos θ
 *
 * RecipeCrop enforces width === height (square crop), so half-width and
 * half-height are the same.  The derivation uses only width throughout.
 *
 * Deprojected branch (input.deprojected === true)
 * ------------------------------------------------
 * When the shipped webp was deprojected, the export route feeds us the
 * NORMALISED square-deproject crop: a non-square source rect (height =
 * width·(b/a)) that gets stretched along image-Y by 1/(b/a) into a square,
 * tilting the disk face-on.  In that frame:
 *
 *   - The disk is round with radius disk.radiusPx (the major-axis extent,
 *     measured in unstretched image-X).  The square side is crop.width, so
 *     diskRadiusFrac = radiusPx / (crop.width / 2).
 *   - The centre needs the minor-axis stretch.  We map the nucleus into the
 *     crop-local frame via the same R(-rotationDeg) step, then stretch the
 *     local-Y by 1/(b/a) (image-Y deproject) while leaving local-X alone,
 *     and normalise both against crop.width (the square side):
 *       localY' = localY / effectiveAxisRatio,  localX' = localX.
 */

import type { RecipeCrop, RecipeDisk } from '../famous-curator/plugin/recipe.ts';
import type { FamousCalibration } from '../../src/@types/loading/FamousCalibration';
import type { Vec2 } from '../../packages/shared/src/@types/math/Vec2';

export type DeriveCalibrationInput = {
  disk: RecipeDisk;
  crop: RecipeCrop;
  /** Catalog axisRatio fallback when disk.axisRatio is absent. */
  catalogAxisRatio: number;
  /** True when the shipped webp was deprojected (texture is face-on). */
  deprojected: boolean;
};

/** Pure. Source-px disk + final crop → normalized final-webp calibration. */
export function deriveFamousCalibration(input: DeriveCalibrationInput): FamousCalibration {
  const { disk, crop, catalogAxisRatio, deprojected } = input;

  // ── Center mapping ────────────────────────────────────────────────────────
  // Translate the nucleus to be relative to the crop centre in source coords.
  const cropCenterX = crop.x + crop.width / 2;
  const cropCenterY = crop.y + crop.height / 2;
  const dx = disk.centerPx[0] - cropCenterX;
  const dy = disk.centerPx[1] - cropCenterY;

  // Apply R(-rotationDeg) to map from the source frame into the crop's local
  // frame.  Same transform cropExtract.ts uses at lines 77-84.
  const rad = (crop.rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const localX = dx * cos + dy * sin;
  const localY = -dx * sin + dy * cos;

  // Normalise to [0,1]^2.  Half-width is the distance from centre to edge of
  // the FINAL square (the deprojected crop is non-square in source pixels, but
  // becomes square after the image-Y stretch — so crop.width is the square
  // side either way).
  const halfWidth = crop.width / 2;

  // The b/a used for both the export deproject stretch and the runtime tilt.
  const effectiveAxisRatio = disk.axisRatio ?? catalogAxisRatio;

  // Deprojected: stretch local-Y by 1/(b/a) so the centre lands where the
  // face-on texture actually shows it; the disk becomes round (axisRatio 1).
  // Non-deprojected: pass the local coords through unchanged.
  const localYNorm = deprojected ? localY / effectiveAxisRatio : localY;
  const center: Vec2 = [(localX + halfWidth) / crop.width, (localYNorm + halfWidth) / crop.width];

  // ── Radius ────────────────────────────────────────────────────────────────
  // Fraction of the final-image half-width, so 1.0 means the disk edge
  // touches the image edge.  radiusPx is the major-axis (image-X) extent in
  // both branches; for the deprojected crop the square side is crop.width.
  const diskRadiusFrac = disk.radiusPx / halfWidth;

  // The disk's 3D plane comes from the catalog's on-sky PA + inclination. The
  // image-frame major-axis angle (≡ 0 for a deprojected crop) only says how an
  // as-shot picture must be turned to meet that PA.
  return { center, diskRadiusFrac, deprojected, majorAxisDeg: disk.paDeg - crop.rotationDeg };
}
