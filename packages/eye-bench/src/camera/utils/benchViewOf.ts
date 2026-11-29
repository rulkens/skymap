import { mat4 } from 'wgpu-matrix';
import type { Vec2 } from '../../../../shared/src/@types/math/Vec2';
import type { BodyFixedPose } from '../../../../../src/@types/camera/pose/BodyFixedPose';
import type { EyeView } from '../../../../../src/@types/eye/EyeView';
import { shiftedFrustum } from '../../../../../src/services/engine/camera/lens/utils/shiftedFrustum';
import { frustumPerspective } from '../../../../../src/utils/camera/frustum/frustumPerspective';
import { BENCH_FOV_Y_DEG } from '../../data/eyeBench.constants';
import { benchLensOf } from './benchLensOf';

const DEG = Math.PI / 180;

/** The camera of a body pose in the eye frame (mm), its near plane no farther than `nearCapMm`
 * (`siteNearCapMm`). The app's lens shift puts the view axis at `shiftNdc` (`coverShiftNdc`: the
 * centre of what the panel leaves uncovered), so every reader of `viewProj` sees the same shifted
 * picture. */
export function benchViewOf(
  arm: BodyFixedPose,
  aspect: number,
  shiftNdc: Readonly<Vec2>,
  nearCapMm: number,
): Omit<EyeView, 'pupilRadiusMm'> {
  const { cameraPos: cameraPosMm, near, far } = benchLensOf(arm, nearCapMm);
  const b = arm.basisLocal;
  const projection = frustumPerspective(
    shiftedFrustum(BENCH_FOV_Y_DEG * DEG, aspect, shiftNdc),
    near,
    far,
  );
  const ahead = [cameraPosMm[0] + b[6], cameraPosMm[1] + b[7], cameraPosMm[2] + b[8]];
  const view = mat4.lookAt(cameraPosMm, ahead, [b[3], b[4], b[5]]);
  return { viewProj: mat4.multiply(projection, view) as Float32Array, cameraPosMm };
}
