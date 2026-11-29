import type { BenchCamera } from '../../../@types/camera/BenchCamera';
import type { SiteFrame } from '../../../@types/camera/SiteFrame';
import { siteRangeM } from '../arms/site/utils/siteRangeM';
import { MM_PER_M } from '../data/mmPerM.constant';
import { bodyFixedOf } from './bodyFixedOf';

/** How far the near plane may stand, mm: half the way to the turntable's pivot and to every site,
 * so what is orbited, or flown to, is never clipped, down to the ganglion cell's 30 µm. The
 * fovea's 0.45 mm standoff keeps it past the 0.05 mm floor, so there it never moves the plane. */
export function siteNearCapMm(camera: BenchCamera, sites: readonly SiteFrame[]): number {
  const arm = bodyFixedOf(camera);
  const pivotMm = camera.arm === 'site' ? camera.pose.rangeM * MM_PER_M : Infinity;
  const sitesMm = sites.map((site) => siteRangeM(arm, site) * MM_PER_M);
  return Math.min(pivotMm, ...sitesMm) / 2;
}
