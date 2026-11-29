import type { FadeBand } from '../../../../../src/@types/math/FadeBand';
import type { Vec3 } from '../../../../shared/src/@types/math/Vec3';
import { fadeBand } from '../../../../../src/utils/math/fadeBand';
import { EYE_FROM_CELL } from '../data/eyeFromCell.constant';

/** How far a thing in the chain with approach band `band` is shown, 0 to 1, for a camera at
 * `cameraPosMm` (eye mm): the band on the camera's distance from the ganglion nucleus, the chain's
 * origin (`EYE_FROM_CELL`). */
export function chainRevealOf(band: FadeBand, cameraPosMm: Readonly<Vec3>): number {
  const distanceMm = Math.hypot(...EYE_FROM_CELL.map((row, axis) => cameraPosMm[axis]! - row[3]));
  return fadeBand(band, distanceMm);
}
