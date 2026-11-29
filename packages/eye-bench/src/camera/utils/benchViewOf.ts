import { mat4 } from 'wgpu-matrix';
import type { Vec2 } from '../../../../shared/src/@types/math/Vec2';
import type { BodyFixedPose } from '../../../../../src/@types/camera/pose/BodyFixedPose';
import type { EyeView } from '../../../../../src/layers/eye/globe/@types/EyeView';
import { shiftedFrustum } from '../../../../../src/services/engine/camera/lens/utils/shiftedFrustum';
import { frustumPerspective } from '../../../../../src/utils/camera/frustum/frustumPerspective';
import { bodyFixedEyeM } from '../../../../../src/utils/camera/surfaceFrame/bodyFixedEyeM';
import type { BenchSceneFrame } from '../../../@types/scene/BenchSceneFrame';
import { BENCH_FOV_Y_DEG } from '../../data/eyeBench.constants';
import { MM_PER_M } from '../data/mmPerM.constant';

const DEG = Math.PI / 180;
/** Keeps the near plane positive, and in front of a section or the fovea seen from closest. */
const MIN_NEAR = 0.05;

/** The camera of a body pose in a scene's own frame and unit (the pose's metres are the unit's
 * thousands, as the eye's are mm). The app's lens shift puts the view axis at `shiftNdc`
 * (`coverShiftNdc`: the centre of what the panel leaves uncovered), so every reader of
 * `viewProj` sees the same shifted picture. */
export function benchViewOf(
  arm: BodyFixedPose,
  aspect: number,
  shiftNdc: Readonly<Vec2>,
  frame: BenchSceneFrame,
): Omit<EyeView, 'pupilRadiusMm'> {
  const eyeM = bodyFixedEyeM(arm);
  const { centre, extent } = frame;
  const cameraPosMm: [number, number, number] = [
    centre[0] + eyeM[0] * MM_PER_M,
    centre[1] + eyeM[1] * MM_PER_M,
    centre[2] + eyeM[2] * MM_PER_M,
  ];
  const b = arm.basisLocal;
  // The planes follow the camera's range to the scene's centre, which a pan leaves off the view axis.
  const range = Math.hypot(eyeM[0], eyeM[1], eyeM[2]) * MM_PER_M;
  const projection = frustumPerspective(
    shiftedFrustum(BENCH_FOV_Y_DEG * DEG, aspect, shiftNdc),
    Math.max(MIN_NEAR, range - extent),
    range + extent,
  );
  const ahead = [cameraPosMm[0] + b[6], cameraPosMm[1] + b[7], cameraPosMm[2] + b[8]];
  const view = mat4.lookAt(cameraPosMm, ahead, [b[3], b[4], b[5]]);
  return { viewProj: mat4.multiply(projection, view) as Float32Array, cameraPosMm };
}
