import type { Vec3 } from '../../../../shared/src/@types/math/Vec3';
import type { EyeDrawFlags } from '../../../../../src/layers/eye/globe/@types/subLayers/EyeDrawFlags';
import type { EyeSubLayerId } from '../../../../../src/layers/eye/globe/@types/subLayers/EyeSubLayerId';

/** Whether a part's label shows: its sub-layer is drawn and its anchor is not in the half the cut
 * removes. The cut's plane is in the frame the anchors are in; "no cut" is an all-zero plane,
 * whose dot product 0 never passes 0, so it needs no case of its own. */
export function isPartShown(
  flags: Pick<EyeDrawFlags, 'subLayers' | 'clipPlane'>,
  subLayer: EyeSubLayerId,
  at: Readonly<Vec3>,
): boolean {
  if (!flags.subLayers[subLayer]) return false;
  const plane = flags.clipPlane;
  if (plane === undefined) return true;
  return plane[0] * at[0] + plane[1] * at[1] + plane[2] * at[2] <= plane[3];
}
