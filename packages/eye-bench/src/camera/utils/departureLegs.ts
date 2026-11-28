import { SITE_CAMERA_ARM } from '../../../../../src/services/engine/camera/arms/site/data/siteCameraArm';
import type { BenchCamera } from '../../../@types/camera/BenchCamera';
import type { BenchPose } from '../../../@types/camera/BenchPose';
import type { BenchSitePose } from '../../../@types/camera/BenchSitePose';
import type { FlightLeg } from '../../../@types/camera/FlightLeg';
import { sitePoseToBodyArm } from '../arms/site/utils/sitePoseToBodyArm';
import { benchPoseOfBodyFixed } from './benchPoseOfBodyFixed';
import { bodyFixedOfBenchPose } from './bodyFixedOfBenchPose';
import { siteFrameOf } from './siteFrameOf';
import { siteRangeM } from '../arms/site/utils/siteRangeM';

/** The site arrival in reverse, to a body pose: the turntable orbits (and unpans) to straight
 * above the site at its range, dollies out the up axis to the range `to` stands at, hands over
 * there, and the body arm orbits on to `to`. From the body arm it is the one body leg. */
export function departureLegs(camera: BenchCamera, to: BenchPose): FlightLeg[] {
  if (camera.arm === 'body') return [{ arm: 'body', from: camera.pose, to }];
  const site = siteFrameOf(camera.pose.siteId);
  const above: BenchSitePose = {
    siteId: site.id,
    headingRad: site.uprightHeadingRad,
    elevationRad: SITE_CAMERA_ARM.elevationCeilRad,
    rangeM: camera.pose.rangeM,
  };
  const out = { ...above, rangeM: siteRangeM(bodyFixedOfBenchPose(to), site) };
  return [
    { arm: 'site', from: camera.pose, to: above },
    { arm: 'site', from: above, to: out },
    { arm: 'body', from: benchPoseOfBodyFixed(sitePoseToBodyArm(out, site)), to },
  ];
}
