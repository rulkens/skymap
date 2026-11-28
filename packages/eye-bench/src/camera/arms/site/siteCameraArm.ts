/**
 * The site arm's band, as the app's `siteCameraArm.engage` / `release` with the site as data. It
 * engages only on the focused site, inside the band, and only where the refold moves nothing (the
 * eye, where it looks, its roll): a camera merely near the site, outside the eye or behind its
 * wall, fails the floors, and one not looking at the site fails the view. It releases on any
 * other focus, past the band or the site's own release range (the floors have eased the camera
 * onto the way out by then), or where the floors break (a flight or a link put it there).
 */

import type { BodyFixedPose } from '../../../../../../src/@types/camera/pose/BodyFixedPose';
import type { CameraTuning } from '../../../../../../src/@types/camera/orbitCamera/CameraTuning';
import type { BenchSitePose } from '../../../../@types/camera/BenchSitePose';
import type { SiteFrame } from '../../../../@types/camera/SiteFrame';
import { sameView } from '../utils/sameView';
import { siteFloorsHold } from './utils/siteFloorsHold';
import { sitePoseFromBodyArm } from './utils/sitePoseFromBodyArm';
import { sitePoseToBodyArm } from './utils/sitePoseToBodyArm';
import { siteRangeM } from './utils/siteRangeM';

export const siteCameraArm = {
  engage(parent: BodyFixedPose, focusId: string, site: SiteFrame, tuning: CameraTuning): boolean {
    if (focusId !== site.id || parent.bodyId !== site.rootHostId) return false;
    if (siteRangeM(parent, site) >= tuning.siteEngageR * site.extentM) return false;
    return sameView(parent, sitePoseToBodyArm(sitePoseFromBodyArm(parent, site), site));
  },

  release(pose: BenchSitePose, focusId: string, site: SiteFrame, tuning: CameraTuning): boolean {
    return (
      focusId !== site.id ||
      pose.rangeM >
        Math.min(tuning.siteDisengageR * site.extentM, site.releaseRangeM ?? Infinity) ||
      !siteFloorsHold(pose, site)
    );
  },
};
