/**
 * The site arm's ground, as the app's `clampedSitePose` with the site as data. The floor ORDER is
 * load-bearing: every floor below depends on the range, so the range is clamped first. A bowl keeps
 * the camera inside a sphere of radius ρ tangent at the pivot, centred up its normal: at range r
 * that holds iff r ≤ 2ρ·sin(elevation). Toward a release range the camera is funnelled onto the
 * way out: tilt off the zenith and pan shrink to zero there. A wheel back in loosens them and
 * moves nothing. The heading is never touched: the body arm takes any roll over. Unlike the app's
 * ceiling the zenith itself is allowed, since the heading there is read from the basis.
 */

import { SITE_CAMERA_ARM } from '../../../../../../../src/services/engine/camera/arms/site/data/siteCameraArm';
import type { BenchSitePose } from '../../../../../@types/camera/BenchSitePose';
import type { SiteFrame } from '../../../../../@types/camera/SiteFrame';
import { SITE_RELEASE_BAND_SHARE } from '../data/siteReleaseBandShare.constant';

export function clampedSitePose(pose: BenchSitePose, site: SiteFrame): BenchSitePose {
  const minRangeM = site.standoffRadii * site.extentM;
  const rangeM = Math.max(pose.rangeM, minRangeM);
  const releaseM = site.releaseRangeM;
  // Linear in log range, as the wheel steps it: each notch spends the same share.
  const freedom =
    releaseM === undefined
      ? 1
      : Math.min(
          1,
          Math.max(
            0,
            Math.log(releaseM / rangeM) /
              (SITE_RELEASE_BAND_SHARE * Math.log(releaseM / minRangeM)),
          ),
        );
  const planeRad = Math.asin(
    Math.min(1, (SITE_CAMERA_ARM.eyeFloorBoundingRadii * site.extentM) / rangeM),
  );
  const bowlRad =
    site.bowlRadiusM === undefined
      ? -Math.PI / 2
      : Math.asin(Math.min(1, rangeM / (2 * site.bowlRadiusM)));
  const zenithRad = (Math.PI / 2) * (1 - freedom);
  const elevationRad = Math.min(
    Math.PI / 2,
    Math.max(planeRad, bowlRad, zenithRad, pose.elevationRad),
  );
  const clamped = { ...pose, rangeM, elevationRad };
  const pan = pose.panM;
  const panLimitM = (site.panRadiusM ?? 0) * freedom;
  const panLenM = pan === undefined ? 0 : Math.hypot(pan[0], pan[1]);
  if (pan === undefined || panLenM <= panLimitM) return clamped;
  const k = panLimitM / panLenM;
  return { ...clamped, panM: [pan[0] * k, pan[1] * k] };
}
