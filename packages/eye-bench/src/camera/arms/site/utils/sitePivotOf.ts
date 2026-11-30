/**
 * Where a pan has carried the turntable's pivot: east and north along the site's surface, as a turn of the whole
 * site frame about the bowl's centre, so the bowl stays tangent at the surface over the pivot (the
 * pivot `depthM` under it, `s` its arc at that depth) and every floor holds there unchanged; on a flat
 * surface (no bowl) the turn's limit, a slide; the third pan component then lifts the pivot along
 * the turned up, off the surface, and turns nothing. The ENU turns WITH the point,
 * never re-derived from the new normal: at a polar site (the fovea's +z) that is degenerate.
 */

import type { Vec3 } from '../../../../../../shared/src/@types/math/Vec3';
import { siteEyeFrame } from '../../../../../../../src/services/engine/camera/arms/utils/siteEyeFrame';
import { dot3 } from '../../../../../../../src/utils/math/dot3';
import type { SiteFrame } from '../../../../../@types/camera/SiteFrame';
import type { SitePivot } from '../../../../../@types/camera/SitePivot';

export function sitePivotOf(site: SiteFrame, panM: Readonly<Vec3> | undefined): SitePivot {
  // siteEyeFrame normalises its argument into the up: handed the normal, it is the site's ENU.
  const frame = siteEyeFrame(site.upRoot);
  const s = panM === undefined ? 0 : Math.hypot(panM[0], panM[1]);
  if (panM === undefined || (s === 0 && panM[2] === 0))
    return { pointRootM: site.pointRootM, frame };
  const { east, north, localUp: up } = frame;
  if (s === 0) {
    const p = site.pointRootM;
    return { pointRootM: [0, 1, 2].map((i) => p[i]! + panM[2] * up[i]!) as Vec3, frame };
  }
  const o = [0, 1, 2].map((i) => (panM[0] * east[i]! + panM[1] * north[i]!) / s) as Vec3;
  const theta = s / ((site.bowlRadiusM ?? Infinity) + (site.depthM ?? 0));
  const [c, sn] = [Math.cos(theta), Math.sin(theta)];
  // o → c·o + s·up and up → c·up − s·o, the axis o × up fixed.
  const turned = (v: Readonly<Vec3>): Vec3 => {
    const [vo, vu] = [dot3(v, o), dot3(v, up)];
    return [0, 1, 2].map(
      (i) => v[i]! + vo * ((c - 1) * o[i]! + sn * up[i]!) + vu * ((c - 1) * up[i]! - sn * o[i]!),
    ) as Vec3;
  };
  const along = theta === 0 ? s : (s * sn) / theta;
  const lift = theta === 0 ? 0 : (s * (1 - c)) / theta;
  const p = site.pointRootM;
  const turnedFrame = { ...frame, localUp: turned(up), east: turned(east), north: turned(north) };
  const u = turnedFrame.localUp;
  return {
    pointRootM: [0, 1, 2].map(
      (i) => p[i]! + along * o[i]! + lift * up[i]! + panM[2] * u[i]!,
    ) as Vec3,
    frame: turnedFrame,
  };
}
