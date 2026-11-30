/**
 * The site arm's floors, as the app's `clampedSitePose` with the site as data. The floor ORDER is
 * load-bearing: every floor below depends on the range, so the range is clamped first, and on the
 * pan. The surface the camera stays above stands `depthM` over the pivot (more by a pan's sink, so a
 * sunk pivot cannot let the camera out of the eye); a bowl keeps the camera inside a sphere of
 * radius ρ tangent there, centred up its normal. Toward a release range the camera is funnelled onto the way out:
 * tilt off the zenith and pan shrink to zero there. A wheel back in loosens them and moves
 * nothing. The heading is never touched: the body arm takes any roll over. Unlike the app's
 * ceiling the zenith itself is allowed, since the heading there is read from the basis. A free
 * orbit has no surface: its elevation wraps, and its funnel caps the tilt either way round.
 */

import { SITE_CAMERA_ARM } from '../../../../../../../src/services/engine/camera/arms/site/data/siteCameraArm';
import { wrapRad } from '../../../../../../../src/utils/math/wrapRad';
import type { BenchSitePose } from '../../../../../@types/camera/BenchSitePose';
import type { SiteFrame } from '../../../../../@types/camera/SiteFrame';
import { SITE_RELEASE_BAND_SHARE } from '../data/siteReleaseBandShare.constant';
import { clampedPan } from './clampedPan';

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
  // The pivot stays between the surface and the retina's outer edge, then within the pan sphere.
  const pan = clampedPan(pose, site, freedom);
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
    // A sunk pivot stands that much deeper under the surface the floors keep the camera above.
    const d = (site.depthM ?? 0) - (pan?.[2] ?? 0);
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
  return { ...pose, rangeM, elevationRad, ...(pan && { panM: pan }) };
}
