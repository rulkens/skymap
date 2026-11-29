import type { Vec3 } from '../../../../../../packages/shared/src/@types/math/Vec3';
import { fadeBand } from '../../../../../utils/math/fadeBand';
import { EYE_MODEL_CENTRE_DEPTH_MM } from '../../data/eye.constants';
import { EYE_INSIDE_GLOBE_FADE_BAND_MM } from '../../data/retinaOct/eyeInsideGlobeFadeBandMm.constant';
import { EYE_INSIDE_Z_FADE_BAND_MM } from '../../data/retinaOct/eyeInsideZFadeBandMm.constant';

/** Whether the OCT patch draws: when its sub-layer is on (a cut view from outside), and always
 *  once the inside light is on at all (light.wesl `insideShare`, the same two bands). Its top
 *  shades as the retina round it does, so it comes in with no visible switch. */
export function retinaLayersDrawn(switchedOn: boolean, cameraPosMm: Vec3): boolean {
  const [x, y, z] = cameraPosMm;
  const insideShare =
    fadeBand(EYE_INSIDE_Z_FADE_BAND_MM, z) *
    fadeBand(EYE_INSIDE_GLOBE_FADE_BAND_MM, Math.hypot(x, y, z + EYE_MODEL_CENTRE_DEPTH_MM));
  return switchedOn || insideShare > 0;
}
