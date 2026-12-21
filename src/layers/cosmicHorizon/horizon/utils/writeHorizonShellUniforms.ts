import type { OrbitCamera } from '../../../../@types/camera/orbitCamera/OrbitCamera';
import type { ViewFrustum } from '../../../../@types/camera/projection/ViewFrustum';
import type { HorizonShellScratch } from '../@types/HorizonShellScratch';
import { SCALE_UNITS } from '../../../../data/scaleUnits';
import { frustumRayAxis } from '../../../../utils/camera/frustum/frustumRayAxis';
import { frameUp } from '../../../../utils/camera/orbitPose/frameUp';
import { imagePlaneBasis } from '../../../../utils/camera/orbitPose/imagePlaneBasis';
import { orbitForwardOf } from '../../../../utils/camera/orbitPose/orbitForwardOf';
import { HORIZON_RADIUS_GPC } from '../data/horizonRadiusGpc';

/**
 * Fill `scratch.f32` with the shell's uniform block (layout: `shaders/horizonShell/io.wesl`):
 * rayAxis + tanHalfY, camRight + tanHalfX, camUp + radiusGpc, cameraPosGpc + fadeAlpha. The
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
  const { f32, fwd, rayAxis, upRef, basis } = scratch;
  orbitForwardOf(cam, fwd);
  imagePlaneBasis(fwd, cam.roll ?? 0, frameUp(cam.upBasis, upRef), basis);
  const { right, up } = basis;
  frustumRayAxis(fwd, right, up, frustum, rayAxis);
  f32.set(rayAxis, 0);
  f32[3] = (frustum.tanUp - frustum.tanDown) / 2;
  f32.set(right, 4);
  f32[7] = (frustum.tanRight - frustum.tanLeft) / 2;
  f32.set(up, 8);
  f32[11] = HORIZON_RADIUS_GPC;
  f32[12] = cam.position[0]! / SCALE_UNITS.GPC_TO_MPC;
  f32[13] = cam.position[1]! / SCALE_UNITS.GPC_TO_MPC;
  f32[14] = cam.position[2]! / SCALE_UNITS.GPC_TO_MPC;
  f32[15] = fadeAlpha;
}
