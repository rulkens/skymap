import type { BenchCamera } from '../../../@types/camera/BenchCamera';
import type { BenchPose } from '../../../@types/camera/BenchPose';
import type { FlightLeg } from '../../../@types/camera/FlightLeg';
import { siteRangeM } from '../arms/site/utils/siteRangeM';
import { aboveSitePose } from './aboveSitePose';
import { benchPoseOfBodyFixed } from './benchPoseOfBodyFixed';
import { bodyFixedOf } from './bodyFixedOf';
import { bodyFixedOfBenchPose } from './bodyFixedOfBenchPose';
import { siteFrameOf } from './siteFrameOf';

/** The site arrival in reverse, to a body pose: from the turntable an orbit (and unpan) to
 * straight above the site at its range, a dolly out the up axis to the range `to` stands at, and
 * an orbit on to `to`. From the body arm it is the one leg. */
export function departureLegs(camera: BenchCamera, to: BenchPose): FlightLeg[] {
  if (camera.arm === 'body') return [{ from: camera.pose, to }];
  const site = siteFrameOf(camera.pose.siteId);
  const above = aboveSitePose(site, camera.pose.rangeM);
  const out = aboveSitePose(site, siteRangeM(bodyFixedOfBenchPose(to), site));
  return [
    { from: benchPoseOfBodyFixed(bodyFixedOf(camera)), to: above },
    { from: above, to: out },
    { from: out, to },
  ];
}
