import { BODY_FOCUS } from '../../../../../../../src/data/selection/bodyFocus';
import type { SiteFrame } from '../../../../../@types/camera/SiteFrame';

/** Where a focus move into a site stops: the app's `arrivalFraming` for a body, the site's extent
 * filling `arrivalSize` of the screen height, kept above the range floor. */
export function siteArrivalRangeM(site: SiteFrame, fovYRad: number): number {
  return Math.max(
    site.extentM / (BODY_FOCUS.arrivalSize * Math.tan(fovYRad / 2)),
    site.standoffRadii * site.extentM,
  );
}
