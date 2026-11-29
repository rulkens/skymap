import type { BenchCamera } from '../../../@types/camera/BenchCamera';
import type { SiteFrame } from '../../../@types/camera/SiteFrame';
import { siteRangeM } from '../arms/site/utils/siteRangeM';
import { siteFrameOf } from './siteFrameOf';
import { MM_PER_M } from '../data/mmPerM.constant';
import { bodyFixedOf } from './bodyFixedOf';

/** How far the near plane may stand, mm: half the way to the turntable's pivot and to every site,
 * so what is orbited, or flown to, is never clipped. The fovea's 0.45 mm standoff keeps it past the
 * 0.05 mm floor, so there it never moves the plane. Nearer than a site's standoff (inside the
 * ganglion cell) its own content stands all round the camera, so the plane comes in as the square
 * of the range, down to half the closest range: 17 nm at 1 µm in the chromatin, where half would
 * cut away 0.5 µm of it. A plane that near still resolves the nucleus wall to 0.2 nm in depth. */
export function siteNearCapMm(camera: BenchCamera, sites: readonly SiteFrame[]): number {
  const arm = bodyFixedOf(camera);
  const capM = (rangeM: number, site: SiteFrame): number => {
    const standoffM = site.standoffRadii * site.extentM;
    const closestM = site.closestRangeM ?? standoffM;
    return Math.min(rangeM, Math.max(closestM, (rangeM * rangeM) / standoffM)) / 2;
  };
  const pivotM =
    camera.arm === 'site' ? capM(camera.pose.rangeM, siteFrameOf(camera.pose.siteId)) : Infinity;
  const sitesM = sites.map((site) => capM(siteRangeM(arm, site), site));
  return Math.min(pivotM, ...sitesM) * MM_PER_M;
}
