import type { FieldCacheState } from '../@types/FieldCacheState';
import type { Vec3 } from '../../../../../../packages/shared/src/@types/math/Vec3';

import { distance3 } from '../../../../../utils/math/distance3';

/**
 * fieldCacheAnchorEye — the eye a frame's key is taken at: the cubes' or the
 * candidate's when the live eye is within `tolerance` of it, else the live
 * eye. The key's headers carry lanes derived from the eye (the dust slice
 * edges), and they compare exactly, so an eye that only settles (a damped
 * camera) or jitters would otherwise read as a new key on every frame.
 */
export function fieldCacheAnchorEye(
  state: FieldCacheState,
  eye: Readonly<Vec3>,
  tolerance: number,
): Readonly<Vec3> {
  for (const held of [state.key, state.candidate]) {
    if (held && distance3(held.eye, eye) <= tolerance) return held.eye;
  }
  return eye;
}
