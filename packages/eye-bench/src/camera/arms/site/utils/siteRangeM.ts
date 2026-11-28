import type { BodyFixedPose } from '../../../../../../../src/@types/camera/pose/BodyFixedPose';
import { bodyFixedEyeM } from '../../../../../../../src/utils/camera/surfaceFrame/bodyFixedEyeM';
import type { SiteFrame } from '../../../../../@types/camera/SiteFrame';

/** How far a body pose's eye stands from the site, unclamped (a refold would cap it at the
 * site's ceiling). */
export function siteRangeM(arm: BodyFixedPose, site: SiteFrame): number {
  const eye = bodyFixedEyeM(arm);
  const p = site.pointRootM;
  return Math.hypot(eye[0] - p[0], eye[1] - p[1], eye[2] - p[2]);
}
