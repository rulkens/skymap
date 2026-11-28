import type { SitePose } from '../../../../../src/@types/camera/pose/SitePose';
import type { SiteFrame } from '../../../@types/camera/SiteFrame';
import { sitePoseFromBodyArm } from '../arms/site/utils/sitePoseFromBodyArm';
import { sitePoseToBodyArm } from '../arms/site/utils/sitePoseToBodyArm';
import { benchPoseOfBodyFixed } from './benchPoseOfBodyFixed';
import { bodyFixedOfBenchPose } from './bodyFixedOfBenchPose';

/** The turntable heading whose roll straight above the site is the body arm's own roll there, so
 * a hand-over at the zenith keeps the picture upright: a round trip through the body arm. */
export function zenithHeadingRad(site: SiteFrame): number {
  const above: SitePose = {
    siteId: site.id,
    headingRad: 0,
    elevationRad: Math.PI / 2,
    rangeM: site.extentM,
  };
  const parent = bodyFixedOfBenchPose(benchPoseOfBodyFixed(sitePoseToBodyArm(above, site)));
  return sitePoseFromBodyArm(parent, site).headingRad;
}
