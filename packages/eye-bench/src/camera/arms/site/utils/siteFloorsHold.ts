import type { BenchSitePose } from '../../../../../@types/camera/BenchSitePose';
import type { SiteFrame } from '../../../../../@types/camera/SiteFrame';
import { sameView } from '../../utils/sameView';
import { clampedSitePose } from './clampedSitePose';
import { sitePoseToBodyArm } from './sitePoseToBodyArm';

/** Whether the site's floors leave this camera where it stands, so a refold into or out of the
 * site arm moves nothing: the same picture, not the same numbers, since a pose read back from the
 * link's degrees is off by an ulp, and the elevation ceiling moves a zenith camera by 1 mrad. */
export function siteFloorsHold(pose: BenchSitePose, site: SiteFrame): boolean {
  return sameView(
    sitePoseToBodyArm(pose, site),
    sitePoseToBodyArm(clampedSitePose(pose, site), site),
  );
}
