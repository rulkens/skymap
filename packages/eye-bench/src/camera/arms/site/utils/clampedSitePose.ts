/**
 * The site arm's ground, as the app's `clampedSitePose` with the site as data. The floor ORDER is
 * load-bearing: every floor below depends on the range, so the range is clamped first. The ground
 * stands `depthM` above the pivot; a bowl keeps the camera inside a sphere of radius ρ tangent
 * there, centred up its normal. Toward a release range the camera is funnelled onto the way out:
 * tilt off the zenith and pan shrink to zero there. A wheel back in loosens them and moves
 * nothing. The pan stays within a half-sphere of the pan radius above the site's ground. The heading is never touched: the body arm takes any roll over. Unlike the app's
 * ceiling the zenith itself is allowed, since the heading there is read from the basis. A free
 * orbit has no ground: its elevation wraps, and its funnel caps the tilt either way round.
 */

import { SITE_CAMERA_ARM } from '../../../../../../../src/services/engine/camera/arms/site/data/siteCameraArm';
import { wrapRad } from '../../../../../../../src/utils/math/wrapRad';
import type { BenchSitePose } from '../../../../../@types/camera/BenchSitePose';
import type { SiteFrame } from '../../../../../@types/camera/SiteFrame';
import { SITE_RELEASE_BAND_SHARE } from '../data/siteReleaseBandShare.constant';

export function clampedSitePose(pose: BenchSitePose, site: SiteFrame): BenchSitePose {
  const standoffM = site.standoffRadii * site.extentM;
  const rangeM = Math.max(pose.rangeM, site.closestRangeM ?? standoffM);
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
              (SITE_RELEASE_BAND_SHARE * Math.log(releaseM / standoffM)),
          ),
        );
  const e = pose.elevationRad;
  let elevationRad: number;
  if (site.freeOrbit === true) {
    // The tilt off the zenith, over the top or from below, capped; a pose inside keeps its numbers.
    const tiltRad = wrapRad(Math.PI / 2 - e);
    const capRad = Math.PI * freedom;
    if (Math.abs(tiltRad) > capRad)
      elevationRad = wrapRad(Math.PI / 2 - Math.sign(tiltRad) * capRad);
    else elevationRad = e > -Math.PI && e <= Math.PI ? e : wrapRad(e);
  } else {
    const d = site.depthM ?? 0;
    const planeRad = Math.asin(
      Math.min(1, (d + SITE_CAMERA_ARM.eyeFloorBoundingRadii * site.extentM) / rangeM),
    );
    // Inside the sphere of radius ρ about the pivot + (ρ + d)·up: sin e ≥ (r² + d² + 2ρd) / 2r(ρ + d).
    const rho = site.bowlRadiusM;
    const bowlRad =
      rho === undefined
        ? -Math.PI / 2
        : Math.asin(
            Math.min(1, (rangeM * rangeM + d * d + 2 * rho * d) / (2 * rangeM * (rho + d))),
          );
    const zenithRad = (Math.PI / 2) * (1 - freedom);
    elevationRad = Math.min(Math.PI / 2, Math.max(planeRad, bowlRad, zenithRad, e));
  }
  const clamped = { ...pose, rangeM, elevationRad };
  // The floors above stand on the ground over the pivot, so the pivot is lifted off it, never sunk.
  const pan = pose.panM && ([pose.panM[0], pose.panM[1], Math.max(0, pose.panM[2])] as const);
  const panLimitM = (site.panRadiusM ?? 0) * freedom;
  const panLenM = pan === undefined ? 0 : Math.hypot(pan[0], pan[1], pan[2]);
  if (pan === undefined) return clamped;
  const k = panLenM <= panLimitM ? 1 : panLimitM / panLenM;
  return { ...clamped, panM: [pan[0] * k, pan[1] * k, pan[2] * k] };
}
