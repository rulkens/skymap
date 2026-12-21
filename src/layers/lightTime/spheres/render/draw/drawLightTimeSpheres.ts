import type { Vec4 } from '../../../../../../packages/shared/src/@types/math/Vec4';
import type { Vec3 } from '../../../../../../packages/shared/src/@types/math/Vec3';
import type { OrbitCamera } from '../../../../../@types/camera/orbitCamera/OrbitCamera';
import type { ViewFrustum } from '../../../../../@types/camera/projection/ViewFrustum';
import type { ImagePlaneBasis } from '../../../../../@types/camera/pose/ImagePlaneBasis';
import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import type { LightTimeLiveness } from '../../@types/LightTimeLiveness';
import type { LightTimeSpheresDef } from '../../@types/LightTimeSpheresDef';
import { bindGroup } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import { imagePlaneBasis } from '../../../../../utils/camera/orbitPose/imagePlaneBasis';
import { frameUp } from '../../../../../utils/camera/orbitPose/frameUp';
import { orbitForwardOf } from '../../../../../utils/camera/orbitPose/orbitForwardOf';
import { frustumRayAxis } from '../../../../../utils/camera/frustum/frustumRayAxis';
import { sphereNdcBounds } from '../../../../../utils/math/sphereNdcBounds';
import { writeUniformBuffer } from '../../../../../utils/gpu/writeUniformBuffer';
import { LIGHT_TIME_MAX_VISIBLE_SPHERES } from '../../data/lightTimeMaxVisibleSpheres.constants';
import { LIGHT_TIME_RECT_PAD } from '../../data/lightTimeRectPad.constants';
import { LIGHT_TIME_SPHERES } from '../../data/lightTimeSpheres';
import { LIGHT_TIME_UNIFORMS } from '../uniforms/lightTimeUniforms';
import { LIGHT_TIME_UNIFORMS_LAYOUT } from '../layouts/lightTimeUniformsLayout';

/** `camPos` is the eye in the same absolute Mpc frame as `liveness.centre`. */
export const drawLightTimeSpheres: DrawFn<
  LightTimeSpheresDef,
  [cam: OrbitCamera, camPos: Readonly<Vec3>, frustum: ViewFrustum, liveness: LightTimeLiveness]
> = (pass, spheres, cam, camPos, frustum, liveness) => {
  const { device, pipelines, resources } = spheres;
  const fwd: Vec3 = [0, 0, 0];
  const rayAxis: Vec3 = [0, 0, 0];
  const upRef: Vec3 = [0, 0, 0];
  const basis: ImagePlaneBasis = { rolledUp: [0, 0, 0], right: [0, 0, 0], up: [0, 0, 0] };
  // Same basis `computeViewProj`'s lookAt derives, so the rays match the scene.
  orbitForwardOf(cam, fwd);
  imagePlaneBasis(fwd, cam.roll ?? 0, frameUp(cam.upBasis, upRef), basis);
  const { right, up } = basis;

  const { centre, opacities } = liveness;
  const eyeX = camPos[0] - centre[0];
  const eyeY = camPos[1] - centre[1];
  const eyeZ = camPos[2] - centre[2];

  const packed: { roOpacity: Vec4; c: Vec4 }[] = [];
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
    packed.push({
      roOpacity: [roX, roY, roZ, opacity],
      c: [roX * roX + roY * roY + roZ * roZ - 1, 0, 0, 0],
    });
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

  // Padded to the shader's fixed array: the slots past `count` are never read.
  const padded = Array.from(
    { length: LIGHT_TIME_MAX_VISIBLE_SPHERES },
    (_, i) => packed[i] ?? { roOpacity: [0, 0, 0, 0] as Vec4, c: [0, 0, 0, 0] as Vec4 },
  );
  writeUniformBuffer(device, resources.uniforms, LIGHT_TIME_UNIFORMS, {
    rayAxis: frustumRayAxis(fwd, right, up, frustum, rayAxis),
    tanHalfY: (tanUp - tanDown) / 2,
    camRight: right,
    tanHalfX: (tanRight - tanLeft) / 2,
    camUp: up,
    count,
    rect: [minX, minY, maxX, maxY],
    spheres: padded,
  });
  const group = bindGroup(device, LIGHT_TIME_UNIFORMS_LAYOUT, { uniforms: resources.uniforms });
  pass.setPipeline(pipelines.spheres);
  pass.setBindGroup(0, group);
  pass.draw(6, 1);
};
