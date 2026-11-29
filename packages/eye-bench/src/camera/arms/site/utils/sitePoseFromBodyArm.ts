/**
 * host body arm → site, the engage, as the app's `sitePoseFromBodyArm` with the site as data.
 * Range and elevation come from the eye. Off the zenith the HEADING is the eye's own azimuth, so
 * the eye does not move whatever roll the body arm had; within the app's 1 mrad of the zenith that
 * azimuth is noise and the basis's right carries it, as the app reads it at every tilt, so a
 * camera straight above (or, on a free orbit, below) keeps its roll as the heading. It lands
 * unpanned.
 */

import type { BodyFixedPose } from '../../../../../../../src/@types/camera/pose/BodyFixedPose';
import type { SitePose } from '../../../../../../../src/@types/camera/pose/SitePose';
import { SITE_CAMERA_ARM } from '../../../../../../../src/services/engine/camera/arms/site/data/siteCameraArm';
import { siteEyeFrame } from '../../../../../../../src/services/engine/camera/arms/utils/siteEyeFrame';
import { bodyFixedEyeM } from '../../../../../../../src/utils/camera/surfaceFrame/bodyFixedEyeM';
import { dot3 } from '../../../../../../../src/utils/math/dot3';
import type { SiteFrame } from '../../../../../@types/camera/SiteFrame';
import { clampedSitePose } from './clampedSitePose';

export function sitePoseFromBodyArm(arm: BodyFixedPose, site: SiteFrame): SitePose {
  const p = site.pointRootM;
  const { east, north, localUp } = siteEyeFrame(site.upRoot);
  const eye = bodyFixedEyeM(arm);
  const rel = [eye[0] - p[0], eye[1] - p[1], eye[2] - p[2]] as const;
  const rangeM = Math.hypot(rel[0], rel[1], rel[2]);
  // A zero range never recovers a heading; the range floor lifts it next.
  const d = Math.max(rangeM, 1e-12);
  const dir = [rel[0] / d, rel[1] / d, rel[2] / d] as const;
  const elevationRad = Math.asin(Math.min(1, Math.max(-1, dot3(dir, localUp))));
  // `canonicalBasisAt(frame, heading + π, …)` leaves right at `sin(heading)·north − cos(heading)·east`.
  const right = [arm.basisLocal[0], arm.basisLocal[1], arm.basisLocal[2]] as const;
  const headingRad =
    Math.abs(elevationRad) < SITE_CAMERA_ARM.elevationCeilRad
      ? Math.atan2(dot3(dir, east), dot3(dir, north))
      : Math.atan2(dot3(right, north), -dot3(right, east));
  return clampedSitePose({ siteId: site.id, headingRad, elevationRad, rangeM }, site);
}
