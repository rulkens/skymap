import type { OrbitCamera } from '../../../../@types/camera/orbitCamera/OrbitCamera';
import type { ViewFrustum } from '../../../../@types/camera/projection/ViewFrustum';
import type { HorizonShellScratch } from '../@types/HorizonShellScratch';
import { SCALE_UNITS } from '../../../../data/scaleUnits';
import { frustumRayAxis } from '../../../../utils/camera/frustum/frustumRayAxis';
import { frameUp } from '../../../../utils/camera/orbitPose/frameUp';
import { imagePlaneBasis } from '../../../../utils/camera/orbitPose/imagePlaneBasis';
import { orbitForwardOf } from '../../../../utils/camera/orbitPose/orbitForwardOf';
import { writeUniforms } from '../../../../utils/gpu/writeUniforms';
import { HORIZON_RADIUS_GPC } from '../data/horizonRadiusGpc';
import { HORIZON_SHELL_UNIFORMS } from '../data/horizonShellUniforms';

/**
 * Fill `scratch.f32` with the shell's uniform block (`HORIZON_SHELL_UNIFORMS`). The
 * basis is built from the camera directly, not by inverting the view-projection (unstable at
 * the shell's near:far ratio), through the shared `imagePlaneBasis` so the shell rolls in
 * lockstep with `computeViewProj`.
 */
export function writeHorizonShellUniforms(
  scratch: HorizonShellScratch,
  cam: OrbitCamera,
  frustum: ViewFrustum,
  fadeAlpha: number,
): void {
  const { f32, fwd, rayAxis, upRef, basis, posGpc } = scratch;
  orbitForwardOf(cam, fwd);
  imagePlaneBasis(fwd, cam.roll ?? 0, frameUp(cam.upBasis, upRef), basis);
  const { right, up } = basis;
  frustumRayAxis(fwd, right, up, frustum, rayAxis);
  posGpc[0] = cam.position[0]! / SCALE_UNITS.GPC_TO_MPC;
  posGpc[1] = cam.position[1]! / SCALE_UNITS.GPC_TO_MPC;
  posGpc[2] = cam.position[2]! / SCALE_UNITS.GPC_TO_MPC;
  writeUniforms(HORIZON_SHELL_UNIFORMS, f32, {
    rayAxis,
    tanHalfY: (frustum.tanUp - frustum.tanDown) / 2,
    camRight: right,
    tanHalfX: (frustum.tanRight - frustum.tanLeft) / 2,
    camUp: up,
    radiusGpc: HORIZON_RADIUS_GPC,
    cameraPosGpc: posGpc,
    fadeAlpha,
  });
}
