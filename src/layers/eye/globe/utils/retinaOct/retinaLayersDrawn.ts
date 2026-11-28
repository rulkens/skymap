import type { Vec3 } from '../../../../../../packages/shared/src/@types/math/Vec3';
import { EYE_MODEL_CENTRE_DEPTH_MM } from '../../data/eye.constants';
import {
  EYE_INSIDE_CORNEA_BACK_Z_MM,
  EYE_INSIDE_GLOBE_RADIUS_MM,
} from '../../data/retinaOct/eyeInsideLight.constants';

/** Whether the OCT patch draws: when its sub-layer is on (a cut view from outside), and always
 *  once the camera is inside the globe, where the inside light starts. Its top shades as the
 *  retina round it does, so it comes in with no visible switch. */
export function retinaLayersDrawn(switchedOn: boolean, cameraPosMm: Vec3): boolean {
  const [x, y, z] = cameraPosMm;
  const fromCentreZ = z + EYE_MODEL_CENTRE_DEPTH_MM;
  const inside =
    z < EYE_INSIDE_CORNEA_BACK_Z_MM &&
    x * x + y * y + fromCentreZ * fromCentreZ < EYE_INSIDE_GLOBE_RADIUS_MM ** 2;
  return switchedOn || inside;
}
