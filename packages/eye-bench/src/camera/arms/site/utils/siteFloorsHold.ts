import type { BenchSitePose } from '../../../../../@types/camera/BenchSitePose';
import type { SiteFrame } from '../../../../../@types/camera/SiteFrame';
import { clampedSitePose } from './clampedSitePose';

/** Whether the site's floors leave this camera where it stands, so a refold into or out of the
 * site arm moves nothing. Only the elevation CEILING may lower it: that guards the turntable's
 * zenith singularity, and moves the camera by range × 1 mrad. */
export function siteFloorsHold(pose: BenchSitePose, site: SiteFrame): boolean {
  const clamped = clampedSitePose(pose, site);
  return (
    clamped.rangeM === pose.rangeM &&
    clamped.elevationRad <= pose.elevationRad &&
    clamped.headingRad === pose.headingRad &&
    clamped.panM === pose.panM
  );
}
