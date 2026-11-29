import type { Vec3 } from '../../../../shared/src/@types/math/Vec3';
import { CELLS_FADE_BAND_MM } from '../data/cellsFadeBandMm.constant';
import { fadeBand } from '../../../../../src/utils/math/fadeBand';
import { EYE_FROM_CELL } from '../data/eyeFromCell.constant';

/** How far the chain is shown, 0 to 1, for a camera at `cameraPosMm` (eye mm): the cells' fade
 * band on the camera's distance from the ganglion nucleus, the chain's origin (`EYE_FROM_CELL`). */
export function chainRevealOf(cameraPosMm: Readonly<Vec3>): number {
  const distanceMm = Math.hypot(...EYE_FROM_CELL.map((row, axis) => cameraPosMm[axis]! - row[3]));
  return fadeBand(CELLS_FADE_BAND_MM, distanceMm);
}
