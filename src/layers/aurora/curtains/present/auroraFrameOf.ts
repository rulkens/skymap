import { mat4d, vec4d } from 'wgpu-matrix';

import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import { SCALE_UNITS } from '../../../../data/scaleUnits';
import { rebaseViewProj } from '../../../../utils/camera/projection/rebaseViewProj';
import { rotateByTranspose } from '../../../../utils/math/rotateByTranspose';
import { BAND_TILE_KM } from '../../band/data/auroraBand.constants';
import { bandMotionAt } from '../../band/utils/bandMotionAt';
import type { AuroraFrame } from '../@types/AuroraFrame';
import type { AuroraFrameInput } from '../@types/AuroraFrameInput';
import { CURTAIN_FLIPBOOK } from '../data/curtainFlipbook.constants';
import { curtainLoopAt } from '../utils/curtainLoopAt';

/**
 * One draw's view rays and eye in Earth's body-fixed axes, km, composed in f64, with the motion
 * at this instant. A pixel's far-plane point is affine in its uv, so three vectors carry every
 * ray and no inverse view-projection is narrowed to f32 (its Mpc-scaled cells would overflow a
 * `normalize`).
 */
export function auroraFrameOf(input: AuroraFrameInput): AuroraFrame {
  const { vp, eyeMpc, earth, simSeconds } = input;
  // `orientation` is local → world; its transpose takes world → local.
  const toBodyFixed = (world: Vec3, scale: number): Vec3 => {
    const [x, y, z] = rotateByTranspose(earth.orientation, world);
    return [x * scale, y * scale, z * scale];
  };

  // Eye-relative inverse: clip z = 0 is reversed-Z's far plane, so the unprojected xyz is the
  // pixel's ray direction (RENDERER.md, far-point form).
  const inverse = mat4d.inverse(rebaseViewProj(vp, eyeMpc));
  const farPoint = (u: number, v: number): Float64Array =>
    vec4d.transformMat4([u * 2 - 1, 1 - v * 2, 0, 1], inverse) as Float64Array;
  const base = farPoint(0, 0);
  const acrossU = farPoint(1, 0);
  const acrossV = farPoint(0, 1);
  const centre = farPoint(0.5, 0.5);
  // The near-plane point is finite and in front of the eye: it fixes the homogeneous sign.
  const near = vec4d.transformMat4([0, 0, 1, 1], inverse);
  const facing = (centre[0]! * near[0]! + centre[1]! * near[1]! + centre[2]! * near[2]!) * near[3]!;
  const scale = (facing < 0 ? -1 : 1) / Math.hypot(centre[0]!, centre[1]!, centre[2]!);
  const span = (to: Float64Array): Vec3 => [
    to[0]! - base[0]!,
    to[1]! - base[1]!,
    to[2]! - base[2]!,
  ];

  return {
    rayBase: toBodyFixed([base[0]!, base[1]!, base[2]!], scale),
    rayAcrossU: toBodyFixed(span(acrossU), scale),
    rayAcrossV: toBodyFixed(span(acrossV), scale),
    camPosKm: toBodyFixed(
      [
        eyeMpc[0] - earth.positionMpc[0],
        eyeMpc[1] - earth.positionMpc[1],
        eyeMpc[2] - earth.positionMpc[2],
      ],
      1 / SCALE_UNITS.KM_TO_MPC,
    ),
    opacity: input.opacity,
    depth: input.depth,
    loop: curtainLoopAt(simSeconds, CURTAIN_FLIPBOOK.alongKm),
    band: bandMotionAt(simSeconds, BAND_TILE_KM),
    debugView: input.debugView,
    sheet: input.sheet,
  };
}
