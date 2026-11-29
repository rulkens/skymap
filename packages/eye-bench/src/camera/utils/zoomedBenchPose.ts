/**
 * The body arm's wheel. Free, it scales the distance to the orbit target. Aimed at a site (the view
 * axis lands at its depth, `siteGroundUnderView`), it scales the range to that point instead: what
 * is looked at, so the rate is the turntable's and a wheel in and out of the site is one path. On
 * the way in the aim is eased onto the site's way in, there at its release range; on the way out,
 * onto the home view's aim (the view the bench opens on), there at its range. Both shrink the
 * off-aim angle and the aimed point's offset with the log range left, the mirror of the turntable's
 * funnel, so from home a wheel in and back out retraces one path. The orbit target stays the point
 * of the view axis nearest the eye's centre (`benchPoseAboutCentre`), which shows nothing and keeps
 * a drag inside the eye.
 */

import type { Vec3 } from '../../../../shared/src/@types/math/Vec3';
import { lerpVec3 } from '../../../../shared/src/utils/math/lerpVec3';
import { normalize3 } from '../../../../shared/src/utils/math/normalize3';
import { siteEyeFrame } from '../../../../../src/services/engine/camera/arms/utils/siteEyeFrame';
import { spentZoomFactor } from '../../../../../src/services/engine/camera/input/utils/spentZoomFactor';
import { bodyFixedEyeM } from '../../../../../src/utils/camera/surfaceFrame/bodyFixedEyeM';
import { dot3 } from '../../../../../src/utils/math/dot3';
import type { BenchPose } from '../../../@types/camera/BenchPose';
import { SITE_RELEASE_BAND_SHARE } from '../arms/site/data/siteReleaseBandShare.constant';
import { MM_PER_M } from '../data/mmPerM.constant';
import { BENCH_DIST_MIN_MM } from '../../data/eyeBench.constants';
import type { SiteFrame } from '../../../@types/camera/SiteFrame';
import { benchPoseAboutCentre } from './benchPoseAboutCentre';
import { bodyFixedOfBenchPose } from './bodyFixedOfBenchPose';
import { siteGroundUnderView } from './siteGroundUnderView';

const DEG = Math.PI / 180;

export function zoomedBenchPose(
  pose: BenchPose,
  factor: number,
  sites: readonly SiteFrame[],
  home: BenchPose,
): BenchPose {
  const arm = bodyFixedOfBenchPose(pose);
  for (const site of sites) {
    const ground = siteGroundUnderView(arm, site);
    if (ground === null) continue;
    const eye = bodyFixedEyeM(arm);
    const rel: Vec3 = [eye[0] - ground[0], eye[1] - ground[1], eye[2] - ground[2]];
    const rangeM = Math.hypot(rel[0], rel[1], rel[2]);
    const zoomedM = rangeM * spentZoomFactor(factor);
    const from: Vec3 = [rel[0] / rangeM, rel[1] / rangeM, rel[2] / rangeM];
    // Where this notch heads, and the share of the log range left to it that the notch spends:
    // the way in, done at the release range, or home's aim, done at home's range.
    let goal: { point: Vec3; dir: Vec3; share: number } | null = null;
    const releaseM = site.releaseRangeM;
    const spent = (goalM: number) =>
      Math.min(1, Math.log(zoomedM / rangeM) / Math.log(goalM / rangeM));
    if (releaseM !== undefined && zoomedM < rangeM) {
      const share = rangeM <= releaseM ? 1 : spent(releaseM);
      goal = { point: site.pointRootM, dir: siteEyeFrame(site.upRoot).localUp, share };
    } else if (releaseM !== undefined && zoomedM > rangeM) {
      const homeArm = bodyFixedOfBenchPose(home);
      const homeGround = siteGroundUnderView(homeArm, site);
      const homeEye = bodyFixedEyeM(homeArm);
      const out = homeGround && ([0, 1, 2].map((i) => homeEye[i]! - homeGround[i]!) as Vec3);
      const homeM = out ? Math.hypot(out[0], out[1], out[2]) : 0;
      if (homeGround && out && rangeM < homeM) {
        goal = { point: homeGround, dir: normalize3(out), share: spent(homeM) };
      }
    }
    let eased = 0;
    if (releaseM !== undefined && goal !== null) {
      // A view that starts by the goal's range has no band left to spend: it turns no faster
      // than the turntable's funnel does (a quarter turn over its band), over more notches.
      const p = goal.point;
      const offRad =
        Math.acos(Math.min(1, dot3(from, goal.dir))) +
        Math.hypot(ground[0] - p[0], ground[1] - p[1], ground[2] - p[2]) / zoomedM;
      const funnelRadPerEfold =
        Math.PI /
        2 /
        (SITE_RELEASE_BAND_SHARE * Math.log(releaseM / (site.standoffRadii * site.extentM)));
      eased = Math.min(
        goal.share,
        (funnelRadPerEfold * Math.abs(Math.log(rangeM / zoomedM))) / offRad,
      );
    }
    const pivot = goal === null ? ground : lerpVec3(ground, goal.point, eased);
    const dir = goal === null ? from : normalize3(lerpVec3(from, goal.dir, eased));
    return benchPoseAboutCentre({
      yawDeg: Math.atan2(dir[0], dir[2]) / DEG,
      pitchDeg: Math.asin(Math.min(1, Math.max(-1, dir[1]))) / DEG,
      rollDeg: pose.rollDeg,
      distMm: zoomedM * MM_PER_M,
      panMm: [pivot[0] * MM_PER_M, pivot[1] * MM_PER_M, pivot[2] * MM_PER_M],
    });
  }
  // The wheel's floor; a pose a flight left nearer (out of a turntable) is not pulled back to it.
  const floorMm = Math.min(pose.distMm, BENCH_DIST_MIN_MM);
  return { ...pose, distMm: Math.max(floorMm, pose.distMm * factor) };
}
