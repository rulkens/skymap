import { mat4d } from 'wgpu-matrix';
import type { Vec2 } from '../../../../shared/src/@types/math/Vec2';
import type { BodyFixedPose } from '../../../../../src/@types/camera/pose/BodyFixedPose';
import { shiftedFrustum } from '../../../../../src/services/engine/camera/lens/utils/shiftedFrustum';
import { frustumPerspectiveF64 } from '../../../../../src/utils/camera/frustum/frustumPerspectiveF64';
import type { AffineRows } from '../../../../../src/layers/retinalCells/chain/@types/AffineRows';
import { benchLensOf } from '../../camera/utils/benchLensOf';
import { BENCH_FOV_Y_DEG } from '../../data/eyeBench.constants';
import { BENCH_SCENES } from '../../scene/data/benchScenes.constant';
import { affineColumnMajor } from '../../../../../src/layers/retinalCells/chain/utils/affineColumnMajor';

const DEG = Math.PI / 180;

/** A placed cell's µm to the eye view's clip space: the eye's own lens and planes (`eyeViewOf`),
 * the view and `eyeFromCell` folded in f64 before the one rounding to f32. The view's −R·camera
 * and the cell's 23 mm cancel there, so what reaches the GPU is the cell seen from the camera,
 * exact to f32 at any range; the eye's f32 `viewProj` times the map would carry its ~2 nm of
 * rounding at 23 mm into every frame. Depth is the eye's, so the cell composites with it. */
export function cellClipFromEye(
  arm: BodyFixedPose,
  aspect: number,
  shiftNdc: Readonly<Vec2>,
  nearCapMm: number,
  eyeFromCell: AffineRows,
): Float32Array {
  const { cameraPos, near, far } = benchLensOf(arm, BENCH_SCENES.eye, nearCapMm);
  const b = arm.basisLocal;
  const ahead = [cameraPos[0] + b[6], cameraPos[1] + b[7], cameraPos[2] + b[8]];
  const view = mat4d.lookAt(cameraPos, ahead, [b[3], b[4], b[5]]);
  const projection = frustumPerspectiveF64(
    shiftedFrustum(BENCH_FOV_Y_DEG * DEG, aspect, shiftNdc),
    near,
    far,
  );
  const viewFromCell = mat4d.multiply(view, affineColumnMajor(eyeFromCell));
  return Float32Array.from(mat4d.multiply(projection, viewFromCell));
}
