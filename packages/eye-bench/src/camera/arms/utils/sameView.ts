import type { BodyFixedPose } from '../../../../../../src/@types/camera/pose/BodyFixedPose';
import { bodyFixedEyeM } from '../../../../../../src/utils/camera/surfaceFrame/bodyFixedEyeM';
import { VIEW_TOLERANCE } from '../data/viewTolerance.constant';

/** Whether two body poses show the same picture: the eye within `VIEW_TOLERANCE` of its range to
 * the anchor, and every basis component (where it looks, how it rolls) within it too. */
export function sameView(a: BodyFixedPose, b: BodyFixedPose): boolean {
  const ea = bodyFixedEyeM(a);
  const eb = bodyFixedEyeM(b);
  const span = Math.max(Math.hypot(...a.eyeRelAnchorM), Math.hypot(...b.eyeRelAnchorM));
  const travel = Math.hypot(ea[0] - eb[0], ea[1] - eb[1], ea[2] - eb[2]);
  const turn = Math.max(...a.basisLocal.map((value, i) => Math.abs(value - b.basisLocal[i]!)));
  return travel <= VIEW_TOLERANCE * span && turn <= VIEW_TOLERANCE;
}
