import type { Vec3 } from '../../../../shared/src/@types/math/Vec3';
import type { BodyFixedPose } from '../../../../../src/@types/camera/pose/BodyFixedPose';
import { bodyFixedEyeM } from '../../../../../src/utils/camera/surfaceFrame/bodyFixedEyeM';
import { EYE_CENTRE_MM, EYE_EXTENT_MM } from '../../data/eyeBench.constants';
import { MM_PER_M } from '../data/mmPerM.constant';

/** Keeps the near plane positive, and in front of a section or the fovea seen from closest. */
const MIN_NEAR = 0.05;

/** Where a body pose's camera stands in the eye frame (mm, in f64), and its near and far planes:
 * the eye's extent kept in front, the near plane no farther than `nearCapMm`. */
export function benchLensOf(
  arm: BodyFixedPose,
  nearCapMm: number,
): { readonly cameraPos: Vec3; readonly near: number; readonly far: number } {
  const eyeM = bodyFixedEyeM(arm);
  const cameraPos: Vec3 = [
    EYE_CENTRE_MM[0] + eyeM[0] * MM_PER_M,
    EYE_CENTRE_MM[1] + eyeM[1] * MM_PER_M,
    EYE_CENTRE_MM[2] + eyeM[2] * MM_PER_M,
  ];
  // The planes follow the camera's range to the eye centre, which a pan leaves off the view axis.
  const range = Math.hypot(eyeM[0], eyeM[1], eyeM[2]) * MM_PER_M;
  return {
    cameraPos,
    near: Math.min(Math.max(MIN_NEAR, range - EYE_EXTENT_MM), nearCapMm),
    far: range + EYE_EXTENT_MM,
  };
}
