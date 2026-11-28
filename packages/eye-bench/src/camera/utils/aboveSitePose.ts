import { siteEyeFrame } from '../../../../../src/services/engine/camera/arms/utils/siteEyeFrame';
import type { BenchPose } from '../../../@types/camera/BenchPose';
import type { SiteFrame } from '../../../@types/camera/SiteFrame';
import { MM_PER_M } from '../data/mmPerM.constant';

const DEG = Math.PI / 180;

/** The body arm straight above a site, looking down its normal from `rangeM`, upright: the pose on
 * the site's way in that every arrival and departure passes through. */
export function aboveSitePose(site: SiteFrame, rangeM: number): BenchPose {
  const up = siteEyeFrame(site.upRoot).localUp;
  const p = site.pointRootM;
  return {
    yawDeg: Math.atan2(up[0], up[2]) / DEG,
    pitchDeg: Math.asin(up[1]) / DEG,
    rollDeg: 0,
    distMm: rangeM * MM_PER_M,
    panMm: [p[0] * MM_PER_M, p[1] * MM_PER_M, p[2] * MM_PER_M],
  };
}
