import type { SiteFrame } from '../../../@types/camera/SiteFrame';
import type { ParamValues } from '../../../@types/params/ParamValues';
import { SITE_FRAMES } from '../../camera/data/siteFrames.constant';
import { isModelPartDrawn } from '../../model/utils/isModelPartDrawn';

/** The sites that may take the camera now (band test, wheel, near plane): the eye's, less those
 * of a part that is not drawn, so the eye with Cells off moves as it did without them. */
export function sitesOf(values: ParamValues): readonly SiteFrame[] {
  return SITE_FRAMES.filter(
    (site) => site.part === undefined || isModelPartDrawn(values, site.part),
  );
}
