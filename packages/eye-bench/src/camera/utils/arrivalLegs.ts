import type { BenchCamera } from '../../../@types/camera/BenchCamera';
import type { FlightLeg } from '../../../@types/camera/FlightLeg';
import type { SiteFrame } from '../../../@types/camera/SiteFrame';
import { siteArrivalRangeM } from '../arms/site/utils/siteArrivalRangeM';
import { siteRangeM } from '../arms/site/utils/siteRangeM';
import { aboveSitePose } from './aboveSitePose';
import { benchPoseOfBodyFixed } from './benchPoseOfBodyFixed';
import { bodyFixedOf } from './bodyFixedOf';
import { siteFrameOf } from './siteFrameOf';

/** The legs from `camera` straight to the site's arrival: one leg from its own turntable, else an
 * orbit to above it at the camera's range and a dolly down its up axis. */
function directLegs(camera: BenchCamera, site: SiteFrame, fovYRad: number): FlightLeg[] {
  const arm = bodyFixedOf(camera);
  const start = camera.arm === 'body' ? camera.pose : benchPoseOfBodyFixed(arm);
  const arrival = aboveSitePose(site, siteArrivalRangeM(site, fovYRad));
  if (camera.arm === 'site' && camera.pose.siteId === site.id) {
    return [{ from: start, to: arrival }];
  }
  const above = aboveSitePose(site, siteRangeM(arm, site));
  return [
    { from: start, to: above },
    { from: above, to: arrival },
  ];
}

/**
 * The generic site arrival (desk survey, decision 3): an orbit to straight above the site at the
 * range the camera stands at, then a dolly down the site's up axis. Through an opening above the
 * site, like the fovea's pupil, that is the way in. Already on the site's turntable, one leg
 * turns, unpans and dollies to the arrival pose. A site reached `via` another first takes that
 * one's arrival, unless the camera is on either's turntable already. The band test engages the
 * site arm at the end.
 */
export function arrivalLegs(camera: BenchCamera, site: SiteFrame, fovYRad: number): FlightLeg[] {
  const on = camera.arm === 'site' ? camera.pose.siteId : null;
  if (site.via === undefined || on === site.id || on === site.via) {
    return directLegs(camera, site, fovYRad);
  }
  const first = arrivalLegs(camera, siteFrameOf(site.via), fovYRad);
  const there: BenchCamera = { arm: 'body', pose: first[first.length - 1]!.to };
  return [...first, ...directLegs(there, site, fovYRad)];
}
