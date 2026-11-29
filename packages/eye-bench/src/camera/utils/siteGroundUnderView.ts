import type { Vec3 } from '../../../../shared/src/@types/math/Vec3';
import type { BodyFixedPose } from '../../../../../src/@types/camera/pose/BodyFixedPose';
import { siteEyeFrame } from '../../../../../src/services/engine/camera/arms/utils/siteEyeFrame';
import { bodyFixedEyeM } from '../../../../../src/utils/camera/surfaceFrame/bodyFixedEyeM';
import { dot3 } from '../../../../../src/utils/math/dot3';
import type { SiteFrame } from '../../../@types/camera/SiteFrame';

/**
 * Where the view axis lands at the site's depth (root-frame metres), the pivot a pan would bring
 * under it, or null when the camera is not aimed at the site: looking away, landing farther from
 * the site than a pan reaches, or, for a site behind an opening, not looking in through it (from
 * beyond its plane) nor standing inside the bowl. That depth is the bowl's sphere `depthM` deeper,
 * or the tangent plane. The wheel's test for heading into a site, what the app's zoom reads from
 * the pick under the cursor.
 */
export function siteGroundUnderView(arm: BodyFixedPose, site: SiteFrame): Vec3 | null {
  const p = site.pointRootM;
  const up = siteEyeFrame(site.upRoot).localUp;
  const eye = bodyFixedEyeM(arm);
  const b = arm.basisLocal;
  const f = [b[6], b[7], b[8]] as const;
  const descent = -dot3(f, up);
  if (descent <= 0) return null;
  const rel = [eye[0] - p[0], eye[1] - p[1], eye[2] - p[2]] as const;
  const heightM = dot3(rel, up);
  const rho = site.bowlRadiusM;
  // The pivot's own sphere, `depthM` under the bowl round the same centre: inside it the far root
  // is the ground ahead.
  const pivotRho = rho === undefined ? undefined : rho + (site.depthM ?? 0);
  const c =
    pivotRho === undefined ? rel : ([0, 1, 2].map((i) => rel[i]! - pivotRho * up[i]!) as Vec3);
  const inBowl = rho !== undefined && Math.hypot(c[0], c[1], c[2]) < rho;
  if (site.opening !== undefined) {
    const { rangeM, radiusM } = site.opening;
    if (heightM > rangeM) {
      const t = (heightM - rangeM) / descent;
      const x = [0, 1, 2].map((i) => rel[i]! + t * f[i]! - rangeM * up[i]!);
      if (Math.hypot(x[0]!, x[1]!, x[2]!) > radiusM) return null;
    } else if (!inBowl) return null;
  }
  let t = heightM / descent;
  if (pivotRho !== undefined) {
    const half = dot3(c, f);
    const disc = half * half - (dot3(c, c) - pivotRho * pivotRho);
    if (disc < 0) return null;
    t = -half + Math.sqrt(disc);
  }
  if (t <= 0) return null;
  const hit = [0, 1, 2].map((i) => rel[i]! + t * f[i]!);
  if (Math.hypot(hit[0]!, hit[1]!, hit[2]!) > (site.panRadiusM ?? site.extentM)) return null;
  return [p[0] + hit[0]!, p[1] + hit[1]!, p[2] + hit[2]!];
}
