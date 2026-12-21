import type { Vec3 } from '../../../../../../packages/shared/src/@types/math/Vec3';
import type { OrbitCamera } from '../../../../../@types/camera/orbitCamera/OrbitCamera';
import type { ViewFrustum } from '../../../../../@types/camera/projection/ViewFrustum';
import type { ImagePlaneBasis } from '../../../../../@types/camera/pose/ImagePlaneBasis';
import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import type { LightTimeLiveness } from '../../@types/LightTimeLiveness';
import type { LightTimeSpheresDef } from '../../@types/LightTimeSpheresDef';
import { bindGroupLayout } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { imagePlaneBasis } from '../../../../../utils/camera/orbitPose/imagePlaneBasis';
import { frameUp } from '../../../../../utils/camera/orbitPose/frameUp';
import { orbitForwardOf } from '../../../../../utils/camera/orbitPose/orbitForwardOf';
import { frustumRayAxis } from '../../../../../utils/camera/frustum/frustumRayAxis';
import { sphereNdcBounds } from '../../../../../utils/math/sphereNdcBounds';
import { writeUniforms } from '../../../../../utils/gpu/writeUniforms';
import { LIGHT_TIME_MAX_VISIBLE_SPHERES } from '../../data/lightTimeMaxVisibleSpheres';
import { LIGHT_TIME_RECT_PAD } from '../../data/lightTimeRectPad';
import { LIGHT_TIME_SPHERES } from '../../data/lightTimeSpheres';
import { LIGHT_TIME_UNIFORMS } from '../../data/lightTimeUniforms';
import { LIGHT_TIME_UNIFORMS_LAYOUT } from '../layouts/lightTimeUniformsLayout';

// Per-frame scratch, allocated once: the values `writeUniforms` reads, rewritten in place.
const values = {
  rayAxis: new Float32Array(3),
  tanHalfY: 0,
  camRight: new Float32Array(3),
  tanHalfX: 0,
  camUp: new Float32Array(3),
  count: 0,
  rect: new Float32Array(4),
  spheres: Array.from({ length: LIGHT_TIME_MAX_VISIBLE_SPHERES }, () => ({
    roOpacity: new Float32Array(4),
    c: new Float32Array(4),
  })),
};
const scratch = new Float32Array(LIGHT_TIME_UNIFORMS.size / 4);
const fwd: Vec3 = [0, 0, 0];
const rayAxis: Vec3 = [0, 0, 0];
const upRef: Vec3 = [0, 0, 0];
const basis: ImagePlaneBasis = { rolledUp: [0, 0, 0], right: [0, 0, 0], up: [0, 0, 0] };
const bindGroups = new WeakMap<GPUBuffer, GPUBindGroup>();

/** `camPos` is the eye in the same absolute Mpc frame as `liveness.centre`. */
export const drawLightTimeSpheres: DrawFn<
  LightTimeSpheresDef,
  [cam: OrbitCamera, camPos: Readonly<Vec3>, frustum: ViewFrustum, liveness: LightTimeLiveness]
> = (pass, spheres, cam, camPos, frustum, liveness) => {
  const { device, pipelines, resources } = spheres;
  // Same basis `computeViewProj`'s lookAt derives, so the rays match the scene.
  orbitForwardOf(cam, fwd);
  imagePlaneBasis(fwd, cam.roll ?? 0, frameUp(cam.upBasis, upRef), basis);
  const { right, up } = basis;

  const { centre, opacities } = liveness;
  const eyeX = camPos[0] - centre[0];
  const eyeY = camPos[1] - centre[1];
  const eyeZ = camPos[2] - centre[2];

  let count = 0;
  let largestRadius = 0;
  for (let i = 0; i < LIGHT_TIME_SPHERES.length && count < LIGHT_TIME_MAX_VISIBLE_SPHERES; i++) {
    const opacity = opacities[i] ?? 0;
    if (!(opacity > 0)) continue;
    // Ascending table, so the last packed sphere is the largest.
    largestRadius = LIGHT_TIME_SPHERES[i]!.radiusMpc;
    const roX = eyeX / largestRadius;
    const roY = eyeY / largestRadius;
    const roZ = eyeZ / largestRadius;
    const slot = values.spheres[count]!;
    slot.roOpacity.set([roX, roY, roZ, opacity]);
    slot.c[0] = roX * roX + roY * roY + roZ * roZ - 1;
    count++;
  }

  // Sphere centre in camera space: centre - eye on the three basis axes.
  const x = -(eyeX * right[0] + eyeY * right[1] + eyeZ * right[2]);
  const y = -(eyeX * up[0] + eyeY * up[1] + eyeZ * up[2]);
  const depth = -(eyeX * fwd[0] + eyeY * fwd[1] + eyeZ * fwd[2]);
  // Wholly behind the eye: nothing to draw.
  if (depth <= -largestRadius) return;
  const { tanLeft, tanRight, tanDown, tanUp } = frustum;
  const [minX, maxX] = sphereNdcBounds(
    x,
    depth,
    largestRadius,
    tanLeft,
    tanRight,
    LIGHT_TIME_RECT_PAD,
  );
  const [minY, maxY] = sphereNdcBounds(
    y,
    depth,
    largestRadius,
    tanDown,
    tanUp,
    LIGHT_TIME_RECT_PAD,
  );

  values.rayAxis.set(frustumRayAxis(fwd, right, up, frustum, rayAxis));
  values.tanHalfY = (tanUp - tanDown) / 2;
  values.camRight.set(right);
  values.tanHalfX = (tanRight - tanLeft) / 2;
  values.camUp.set(up);
  values.count = count;
  values.rect.set([minX, minY, maxX, maxY]);
  writeUniforms(LIGHT_TIME_UNIFORMS, scratch, values);
  device.queue.writeBuffer(resources.uniforms, 0, scratch);

  let bindGroup = bindGroups.get(resources.uniforms);
  if (bindGroup === undefined) {
    bindGroup = device.createBindGroup({
      label: 'lightTime-bg-uniforms',
      layout: bindGroupLayout(device, LIGHT_TIME_UNIFORMS_LAYOUT),
      entries: [{ binding: 0, resource: { buffer: resources.uniforms } }],
    });
    bindGroups.set(resources.uniforms, bindGroup);
  }
  pass.setPipeline(pipelines.spheres);
  pass.setBindGroup(0, bindGroup);
  pass.draw(6, 1);
};
