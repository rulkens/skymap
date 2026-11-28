import { mat4 } from 'wgpu-matrix';
import type { BodyFixedPose } from '../../../../../src/@types/camera/pose/BodyFixedPose';
import type { EyeView } from '../../../../../src/layers/eye/globe/@types/EyeView';
import { bodyFixedEyeM } from '../../../../../src/utils/camera/surfaceFrame/bodyFixedEyeM';
import { BENCH_FOV_Y_DEG, EYE_CENTRE_MM, EYE_EXTENT_MM } from '../../data/eyeBench.constants';
import { MM_PER_M } from '../data/mmPerM.constant';

const DEG = Math.PI / 180;
/** Keeps the near plane positive, and in front of a section or the fovea seen from closest. */
const MIN_NEAR_MM = 0.05;

/** The camera of a body pose, in the eye frame the renderer draws in (mm, cornea apex at 0). */
export function eyeViewOf(arm: BodyFixedPose, pupilRadiusMm: number, aspect: number): EyeView {
  const eyeM = bodyFixedEyeM(arm);
  const cameraPosMm: [number, number, number] = [
    EYE_CENTRE_MM[0] + eyeM[0] * MM_PER_M,
    EYE_CENTRE_MM[1] + eyeM[1] * MM_PER_M,
    EYE_CENTRE_MM[2] + eyeM[2] * MM_PER_M,
  ];
  const b = arm.basisLocal;
  // The planes follow the camera's range to the eye itself, which a pan leaves off the view axis.
  const range = Math.hypot(eyeM[0], eyeM[1], eyeM[2]) * MM_PER_M;
  const projection = mat4.perspective(
    BENCH_FOV_Y_DEG * DEG,
    aspect,
    Math.max(MIN_NEAR_MM, range - EYE_EXTENT_MM),
    range + EYE_EXTENT_MM,
  );
  const ahead = [cameraPosMm[0] + b[6], cameraPosMm[1] + b[7], cameraPosMm[2] + b[8]];
  const view = mat4.lookAt(cameraPosMm, ahead, [b[3], b[4], b[5]]);
  return { viewProj: mat4.multiply(projection, view) as Float32Array, cameraPosMm, pupilRadiusMm };
}
