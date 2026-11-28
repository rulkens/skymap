import type { SitePose } from '../../../../../src/@types/camera/pose/SitePose';
import { SITE_CAMERA_ARM } from '../../../../../src/services/engine/camera/arms/site/data/siteCameraArm';
import type { BenchCamera } from '../../../@types/camera/BenchCamera';
import type { FlightLeg } from '../../../@types/camera/FlightLeg';
import type { SiteFrame } from '../../../@types/camera/SiteFrame';
import { siteArrivalRangeM } from '../arms/site/utils/siteArrivalRangeM';
import { sitePoseToBodyArm } from '../arms/site/utils/sitePoseToBodyArm';
import { benchPoseOfBodyFixed } from './benchPoseOfBodyFixed';
import { bodyFixedOf } from './bodyFixedOf';
import { bodyFixedOfBenchPose } from './bodyFixedOfBenchPose';
import { siteRangeM } from '../arms/site/utils/siteRangeM';
import { zenithHeadingRad } from './zenithHeadingRad';

/**
 * The generic site arrival (desk survey, decision 3): the body arm orbits to straight above the
 * site at the range it stands at, hands over there (an exact refold), and the site arm dollies
 * down the site's up axis. Through an opening above the site, like the fovea's pupil, that is the
 * way in. Already on the site's turntable, one leg turns and dollies to the arrival pose.
 */
export function arrivalLegs(camera: BenchCamera, site: SiteFrame, fovYRad: number): FlightLeg[] {
  const arrival = {
    headingRad: zenithHeadingRad(site),
    elevationRad: SITE_CAMERA_ARM.elevationCeilRad,
    rangeM: siteArrivalRangeM(site, fovYRad),
  };
  if (camera.arm === 'site' && camera.pose.siteId === site.id) {
    return [{ arm: 'site', from: camera.pose, to: { ...camera.pose, ...arrival } }];
  }
  const start = camera.arm === 'body' ? camera.pose : benchPoseOfBodyFixed(bodyFixedOf(camera));
  const above: SitePose = {
    ...arrival,
    siteId: site.id,
    rangeM: siteRangeM(bodyFixedOfBenchPose(start), site),
  };
  return [
    { arm: 'body', from: start, to: benchPoseOfBodyFixed(sitePoseToBodyArm(above, site)) },
    { arm: 'site', from: above, to: { ...above, rangeM: arrival.rangeM } },
  ];
}
