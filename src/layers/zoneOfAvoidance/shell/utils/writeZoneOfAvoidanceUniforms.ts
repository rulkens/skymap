import type { OrbitCamera } from '../../../../@types/camera/orbitCamera/OrbitCamera';
import type { ViewFrustum } from '../../../../@types/camera/projection/ViewFrustum';
import type { PickWindowNdc } from '../../../../@types/engine/frame/PickWindowNdc';
import type { ZoneOfAvoidanceTuning } from '../../@types/ZoneOfAvoidanceTuning';
import type { ZoneOfAvoidanceScratch } from '../@types/ZoneOfAvoidanceScratch';
import type { ZoneOfAvoidanceShell } from '../@types/ZoneOfAvoidanceShell';
import { frustumRayAxis } from '../../../../utils/camera/frustum/frustumRayAxis';
import { frameUp } from '../../../../utils/camera/orbitPose/frameUp';
import { imagePlaneBasis } from '../../../../utils/camera/orbitPose/imagePlaneBasis';
import { orbitForwardOf } from '../../../../utils/camera/orbitPose/orbitForwardOf';

/**
 * Fill `scratch.f32` with the band's uniform block (layout: `shaders/zoneOfAvoidance/io.wesl`),
 * shared by the visual and pick draws: the pick fragment reruns the same alpha to decide whether
 * a fragment is hit-testable. The basis is the horizon shell's (rolled frame pole, so the rays
 * agree with `computeViewProj`). Word 25 (packedId) is the pick draw's to set; 26..27 stay zero.
 */
export function writeZoneOfAvoidanceUniforms(
  scratch: ZoneOfAvoidanceScratch,
  cam: OrbitCamera,
  frustum: ViewFrustum,
  tuning: ZoneOfAvoidanceTuning,
  shell: ZoneOfAvoidanceShell,
  fadeAlpha: number,
  windowNdc: PickWindowNdc,
): void {
  const { f32, fwd, rayAxis, upRef, basis } = scratch;
  orbitForwardOf(cam, fwd);
  imagePlaneBasis(fwd, cam.roll ?? 0, frameUp(cam.upBasis, upRef), basis);
  const { right, up } = basis;
  frustumRayAxis(fwd, right, up, frustum, rayAxis);
  // The knob is a normalised fraction of the shell's radial span; the shader's exponential
  // decay wants an absolute Mpc e-folding length, converted here and nowhere else.
  const radialFalloffMpc = tuning.radialFalloff * (shell.outerRadiusMpc - shell.innerRadiusMpc);

  f32.set(rayAxis, 0);
  f32[3] = (frustum.tanUp - frustum.tanDown) / 2;
  f32.set(right, 4);
  f32[7] = (frustum.tanRight - frustum.tanLeft) / 2;
  f32.set(up, 8);
  f32[11] = shell.innerRadiusMpc;
  f32[12] = cam.position[0]!;
  f32[13] = cam.position[1]!;
  f32[14] = cam.position[2]!;
  f32[15] = shell.outerRadiusMpc;
  f32.set(tuning.color, 16);
  f32[19] = shell.bulgeDeg;
  f32[20] = shell.anticenterDeg;
  f32[21] = tuning.intensity;
  f32[22] = radialFalloffMpc;
  f32[23] = tuning.edgeSharpness;
  f32[24] = fadeAlpha;
  f32[28] = windowNdc.centre[0];
  f32[29] = windowNdc.centre[1];
  f32[30] = windowNdc.halfExtent[0];
  f32[31] = windowNdc.halfExtent[1];
}
