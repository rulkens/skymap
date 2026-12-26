import type { OrbitCamera } from '../../../../@types/camera/orbitCamera/OrbitCamera';
import type { ViewFrustum } from '../../../../@types/camera/projection/ViewFrustum';
import type { PickWindowNdc } from '../../../../@types/engine/frame/PickWindowNdc';
import type { ZoneOfAvoidanceTuning } from '../../@types/ZoneOfAvoidanceTuning';
import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import type { ImagePlaneBasis } from '../../../../@types/camera/pose/ImagePlaneBasis';
import type { ZoneOfAvoidanceShell } from '../@types/ZoneOfAvoidanceShell';
import { frustumRayAxis } from '../../../../utils/camera/frustum/frustumRayAxis';
import { frameUp } from '../../../../utils/camera/orbitPose/frameUp';
import { imagePlaneBasis } from '../../../../utils/camera/orbitPose/imagePlaneBasis';
import { orbitForwardOf } from '../../../../utils/camera/orbitPose/orbitForwardOf';
import { writeUniformBuffer } from '../../../../utils/gpu/writeUniformBuffer';
import { ZONE_OF_AVOIDANCE_UNIFORMS } from '../render/uniforms/zoneOfAvoidanceUniforms';

/**
 * Pack the band's uniform block (`ZONE_OF_AVOIDANCE_UNIFORMS`) and upload it to `buffer`,
 * shared by the visual and pick draws: the pick fragment reruns the same alpha to decide whether
 * a fragment is hit-testable. The basis is the horizon shell's (rolled frame pole, so the rays
 * agree with `computeViewProj`). `packedId` is the pick draw's stamp; the visual draw passes 0.
 */
export function writeZoneOfAvoidanceUniforms(
  device: GPUDevice,
  buffer: GPUBuffer,
  cam: OrbitCamera,
  frustum: ViewFrustum,
  tuning: ZoneOfAvoidanceTuning,
  shell: ZoneOfAvoidanceShell,
  fadeAlpha: number,
  windowNdc: PickWindowNdc,
  packedId: number,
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
  // The knob is a normalised fraction of the shell's radial span; the shader's exponential
  // decay wants an absolute Mpc e-folding length, converted here and nowhere else.
  const radialFalloffMpc = tuning.radialFalloff * (shell.outerRadiusMpc - shell.innerRadiusMpc);

  writeUniformBuffer(device, buffer, ZONE_OF_AVOIDANCE_UNIFORMS, {
    rayAxis,
    tanHalfY: (frustum.tanUp - frustum.tanDown) / 2,
    camRight: right,
    tanHalfX: (frustum.tanRight - frustum.tanLeft) / 2,
    camUp: up,
    innerRadiusMpc: shell.innerRadiusMpc,
    cameraPosMpc: cam.position,
    outerRadiusMpc: shell.outerRadiusMpc,
    color: tuning.color,
    bulgeDeg: shell.bulgeDeg,
    anticenterDeg: shell.anticenterDeg,
    intensity: tuning.intensity,
    radialFalloffMpc,
    edgeSharpness: tuning.edgeSharpness,
    fadeAlpha,
    packedId,
    windowNdcCentre: windowNdc.centre,
    windowNdcHalf: windowNdc.halfExtent,
  });
}
