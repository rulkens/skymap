import type { SiteFrame } from '../../../@types/camera/SiteFrame';
import type { ParamValues } from '../../../@types/params/ParamValues';
import { isModelPartDrawn } from '../../model/utils/isModelPartDrawn';
import { sceneFrameOf } from './sceneFrameOf';

/** The sites that may take the camera now (band test, wheel, near plane): the shown scene's, less
 * those of a part that is not drawn, so the eye with Cells off moves as it did without them. */
export function sitesOf(values: ParamValues): readonly SiteFrame[] {
  return sceneFrameOf(values).sites.filter(
    (site) => site.part === undefined || isModelPartDrawn(values, site.part),
  );
}
