import type { Vec3 } from '../../../../shared/src/@types/math/Vec3';
import type { EyeDrawFlags } from '../../../../../src/layers/eye/globe/@types/subLayers/EyeDrawFlags';
import type { EyeSubLayerId } from '../../../../../src/layers/eye/globe/@types/subLayers/EyeSubLayerId';
import type { EyeOpenings } from '../../../@types/pick/EyeOpenings';
import { isSightLineOpen } from '../../utils/pick/isSightLineOpen';

/** Whether a part's label shows: its sub-layer is drawn, its anchor is not in the half the cut
 * removes, and the camera sees it (the double-click's own rule). "No cut" is an all-zero plane,
 * whose dot product 0 never passes 0, so it needs no case of its own. */
export function isPartShown(
  subLayers: EyeDrawFlags['subLayers'],
  subLayer: EyeSubLayerId,
  at: Readonly<Vec3>,
  cameraMm: Readonly<Vec3>,
  openings: EyeOpenings,
): boolean {
  if (!subLayers[subLayer]) return false;
  const [nx, ny, nz, offset] = openings.clipPlane;
  if (nx * at[0] + ny * at[1] + nz * at[2] > offset) return false;
  return isSightLineOpen(cameraMm, at, openings);
}
