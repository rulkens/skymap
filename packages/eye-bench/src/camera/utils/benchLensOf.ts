import type { Vec3 } from '../../../../shared/src/@types/math/Vec3';
import type { BodyFixedPose } from '../../../../../src/@types/camera/pose/BodyFixedPose';
import { bodyFixedEyeM } from '../../../../../src/utils/camera/surfaceFrame/bodyFixedEyeM';
import type { BenchSceneFrame } from '../../../@types/scene/BenchSceneFrame';
import { MM_PER_M } from '../data/mmPerM.constant';

/** Keeps the near plane positive, and in front of a section or the fovea seen from closest. */
const MIN_NEAR = 0.05;

/** Where a body pose's camera stands in a scene's own frame and unit (in f64), and its near and
 * far planes: the scene's extent kept in front, the near plane no farther than `nearCap`. */
export function benchLensOf(
  arm: BodyFixedPose,
  frame: BenchSceneFrame,
  nearCap: number,
): { readonly cameraPos: Vec3; readonly near: number; readonly far: number } {
  const eyeM = bodyFixedEyeM(arm);
  const { centre, extent } = frame;
  const cameraPos: Vec3 = [
    centre[0] + eyeM[0] * MM_PER_M,
    centre[1] + eyeM[1] * MM_PER_M,
    centre[2] + eyeM[2] * MM_PER_M,
  ];
  // The planes follow the camera's range to the scene's centre, which a pan leaves off the view axis.
  const range = Math.hypot(eyeM[0], eyeM[1], eyeM[2]) * MM_PER_M;
  return {
    cameraPos,
    near: Math.min(Math.max(MIN_NEAR, range - extent), nearCap),
    far: range + extent,
  };
}
