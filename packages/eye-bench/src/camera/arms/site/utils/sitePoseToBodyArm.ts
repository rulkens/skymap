/**
 * site → host body arm, the release, as the app's `sitePoseToBodyArm` with the site as data: the
 * arm lands anchored AT the pivot (the site, or where a pan carried it), looking at it from the
 * same eye with the turntable's roll-free basis, so the camera does not move.
 * `site.id === pose.siteId` is a precondition, not a check.
 */

import type { Vec3 } from '../../../../../../shared/src/@types/math/Vec3';
import type { BodyFixedPose } from '../../../../../../../src/@types/camera/pose/BodyFixedPose';
import { canonicalBasisAt } from '../../../../../../../src/utils/camera/surfaceFrame/canonicalBasisAt';
import type { BenchSitePose } from '../../../../../@types/camera/BenchSitePose';
import type { SiteFrame } from '../../../../../@types/camera/SiteFrame';
import { sitePivotOf } from './sitePivotOf';

export function sitePoseToBodyArm(pose: BenchSitePose, site: SiteFrame): BodyFixedPose {
  const { pointRootM, frame } = sitePivotOf(site, pose.panM);
  const ce = Math.cos(pose.elevationRad);
  const se = Math.sin(pose.elevationRad);
  const ch = Math.cos(pose.headingRad);
  const sh = Math.sin(pose.headingRad);
  const { east, north, localUp } = frame;
  const eyeRelAnchorM: Vec3 = [
    pose.rangeM * (ce * (ch * north[0] + sh * east[0]) + se * localUp[0]),
    pose.rangeM * (ce * (ch * north[1] + sh * east[1]) + se * localUp[1]),
    pose.rangeM * (ce * (ch * north[2] + sh * east[2]) + se * localUp[2]),
  ];
  return {
    bodyId: site.rootHostId,
    anchorLocalM: [pointRootM[0], pointRootM[1], pointRootM[2]],
    eyeRelAnchorM,
    basisLocal: canonicalBasisAt(frame, pose.headingRad + Math.PI, Math.PI / 2 - pose.elevationRad),
  };
}
