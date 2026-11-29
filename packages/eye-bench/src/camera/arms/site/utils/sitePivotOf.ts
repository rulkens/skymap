/**
 * Where a pan has carried the turntable's pivot: along the site's ground, as a turn of the whole
 * site frame about the bowl's centre, so the bowl stays tangent at the ground over the pivot (the
 * pivot `depthM` under it, `s` its arc at that depth) and every floor holds there unchanged; on flat
 * ground (no bowl) the turn's limit, a slide. The ENU turns WITH the point,
 * never re-derived from the new normal: at a polar site (the fovea's +z) that is degenerate.
 */

import type { Vec2 } from '../../../../../../shared/src/@types/math/Vec2';
import type { Vec3 } from '../../../../../../shared/src/@types/math/Vec3';
import { siteEyeFrame } from '../../../../../../../src/services/engine/camera/arms/utils/siteEyeFrame';
import { dot3 } from '../../../../../../../src/utils/math/dot3';
import type { SiteFrame } from '../../../../../@types/camera/SiteFrame';
import type { SitePivot } from '../../../../../@types/camera/SitePivot';

export function sitePivotOf(site: SiteFrame, panM: Readonly<Vec2> | undefined): SitePivot {
  // siteEyeFrame normalises its argument into the up: handed the normal, it is the site's ENU.
  const frame = siteEyeFrame(site.upRoot);
  const s = panM === undefined ? 0 : Math.hypot(panM[0], panM[1]);
  if (panM === undefined || s === 0) return { pointRootM: site.pointRootM, frame };
  const { east, north, localUp: up } = frame;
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
  return {
    pointRootM: [0, 1, 2].map((i) => p[i]! + along * o[i]! + lift * up[i]!) as Vec3,
    frame: { ...frame, localUp: turned(up), east: turned(east), north: turned(north) },
  };
}
