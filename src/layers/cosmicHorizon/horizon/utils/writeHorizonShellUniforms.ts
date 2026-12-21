import type { OrbitCamera } from '../../../../@types/camera/orbitCamera/OrbitCamera';
import type { ViewFrustum } from '../../../../@types/camera/projection/ViewFrustum';
import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import type { ImagePlaneBasis } from '../../../../@types/camera/pose/ImagePlaneBasis';
import { SCALE_UNITS } from '../../../../data/scaleUnits';
import { frustumRayAxis } from '../../../../utils/camera/frustum/frustumRayAxis';
import { frameUp } from '../../../../utils/camera/orbitPose/frameUp';
import { imagePlaneBasis } from '../../../../utils/camera/orbitPose/imagePlaneBasis';
import { orbitForwardOf } from '../../../../utils/camera/orbitPose/orbitForwardOf';
import { writeUniformBuffer } from '../../../../utils/gpu/writeUniformBuffer';
import { HORIZON_RADIUS_GPC } from '../data/horizonRadiusGpc';
import { HORIZON_SHELL_UNIFORMS } from '../render/uniforms/horizonShellUniforms';

/**
 * Pack the shell's uniform block (`HORIZON_SHELL_UNIFORMS`) and upload it to `buffer`. The
 * basis is built from the camera directly, not by inverting the view-projection (unstable at
 * the shell's near:far ratio), through the shared `imagePlaneBasis` so the shell rolls in
 * lockstep with `computeViewProj`.
 */
export function writeHorizonShellUniforms(
  device: GPUDevice,
  buffer: GPUBuffer,
  cam: OrbitCamera,
  frustum: ViewFrustum,
  fadeAlpha: number,
): void {
  // Per-draw temporaries: a few 3-vectors once a frame, not worth a resource.
  const fwd: Vec3 = [0, 0, 0];
  const rayAxis: Vec3 = [0, 0, 0];
  const upRef: Vec3 = [0, 0, 0];
  const basis: ImagePlaneBasis = { rolledUp: [0, 0, 0], right: [0, 0, 0], up: [0, 0, 0] };
  orbitForwardOf(cam, fwd);
  imagePlaneBasis(fwd, cam.roll ?? 0, frameUp(cam.upBasis, upRef), basis);
  const { right, up } = basis;
  frustumRayAxis(fwd, right, up, frustum, rayAxis);
  writeUniformBuffer(device, buffer, HORIZON_SHELL_UNIFORMS, {
    rayAxis,
    tanHalfY: (frustum.tanUp - frustum.tanDown) / 2,
    camRight: right,
    tanHalfX: (frustum.tanRight - frustum.tanLeft) / 2,
    camUp: up,
    radiusGpc: HORIZON_RADIUS_GPC,
    cameraPosGpc: [
      cam.position[0]! / SCALE_UNITS.GPC_TO_MPC,
      cam.position[1]! / SCALE_UNITS.GPC_TO_MPC,
      cam.position[2]! / SCALE_UNITS.GPC_TO_MPC,
    ],
    fadeAlpha,
  });
}
