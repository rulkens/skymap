/**
 * eyeViewOf — the eye renderer's view from the frame's body-m row: the eye frame (mm, origin at
 * the cornea apex, +z out of the pupil) lies in the body's frame (m, origin at the globe's centre)
 * and the body in its host's. The camera sits at the origin of the row's `slabVp` space, so its
 * eye-frame position is the inverse model's translation. All f64 until the narrowing.
 */

import { mat4d } from 'wgpu-matrix';
import type { Mat3 } from '../../../../@types/math/Mat3';
import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import { mat4dFromMat3 } from '../../../../utils/math/mat4dFromMat3';
import { narrowMat4 } from '../../../../utils/math/narrowMat4';
import { EYE_MODEL_CENTRE_DEPTH_MM } from '../data/eye.constants';
import { PUPIL_RADIUS_REST_MM } from '../data/pupilRadiusRestMm.constant';
import type { EyeView } from '../../../../@types/eye/EyeView';

const MM_TO_M = 1e-3;

export function eyeViewOf(
  slabVp: Float64Array,
  posM: Readonly<Vec3>,
  eyeRelBodyM: Readonly<Vec3>,
  rotM: Readonly<Mat3>,
): EyeView {
  const bodyFromEye = mat4d.multiply(
    mat4d.translation([0, 0, EYE_MODEL_CENTRE_DEPTH_MM * MM_TO_M]),
    mat4d.uniformScaling(MM_TO_M),
  );
  const rowFromEye = mat4d.multiply(
    mat4d.multiply(
      mat4d.translation([
        posM[0] - eyeRelBodyM[0],
        posM[1] - eyeRelBodyM[1],
        posM[2] - eyeRelBodyM[2],
      ]),
      mat4dFromMat3(rotM),
    ),
    bodyFromEye,
  );
  const inverse = mat4d.inverse(rowFromEye);
  return {
    viewProj: narrowMat4(mat4d.multiply(slabVp, rowFromEye) as Float64Array),
    cameraPosMm: [inverse[12]!, inverse[13]!, inverse[14]!],
    pupilRadiusMm: PUPIL_RADIUS_REST_MM,
  };
}
