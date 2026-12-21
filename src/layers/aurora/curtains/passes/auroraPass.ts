import { mat4d, vec4d } from 'wgpu-matrix';

import type { ContentPass } from '../../../../@types/engine/frame/ContentPass';
import type { Mat3 } from '../../../../@types/math/Mat3';
import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import type { AuroraRuntime } from '../../@types/AuroraRuntime';
import { rebaseViewProj } from '../../../../utils/camera/projection/rebaseViewProj';
import { SCENE_EARTH } from '../../../../data/bodies/sceneEarth';
import { SCALE_UNITS } from '../../../../data/scaleUnits';
import { sampledDepthBinding } from '../../../../services/engine/frame/sampledDepthBinding';
import { sceneBodyStates } from '../../../../services/engine/frame/sceneBodyStates';
import { SECONDS_PER_DAY } from '../../../../data/time/secondsPerDay';
import { BAND_CELL_KM, BAND_WIDTH_CELLS } from '../../band/data/auroraBand.constants';
import { CURTAIN_FLIPBOOK } from '../data/curtainFlipbook.constants';
import { bandMotionAt } from '../../band/utils/bandMotionAt';
import { curtainLoopAt } from '../utils/curtainLoopAt';
import { passDef } from '../../../../services/engine/frame/passDef';
import type { AuroraFrame } from '../@types/AuroraFrame';
import { auroraUniformValues } from '../present/auroraUniformValues';
import { drawAurora } from '../render/draw/drawAurora';

/**
 * The auroral curtain raymarch into the reduced-res `aurora` target, on the NEAR0 line after the
 * body composite so `foreground:0`'s depth is complete. The view rays and the eye are composed
 * here in f64 and handed over in Earth's body-fixed axes, km: the far-plane point of a pixel is
 * affine in its uv, so three vectors carry every ray and no inverse view-projection is narrowed
 * to f32 (its Mpc-scaled cells would overflow a `normalize`).
 */
export function auroraPass(runtime: AuroraRuntime): ContentPass<'aurora'> {
  return passDef({
    name: 'aurora',
    fade: 'aurora',

    drawRenderers: () => ({ aurora: runtime.renderer }),

    enabled(state, ctx) {
      // Without the baked band there is nothing to march, and the target need not be cleared.
      // Before the mask lands a march shows the zero mask's step grid; a mask the loader gave
      // up on draws unjittered rather than keeping the aurora off for the session.
      const mask = runtime.jitterMaskSlot.state().kind;
      return (
        (mask === 'ready' || mask === 'error') &&
        runtime.band.current !== null &&
        sceneBodyStates(state, ctx).has(SCENE_EARTH.id)
      );
    },

    draw(pass, view, ctx, state, { aurora }, fade) {
      const earth = sceneBodyStates(state, ctx).get(SCENE_EARTH.id);
      const band = runtime.band.current;
      if (earth === undefined || band === null) return;
      const eye = view.camPos;
      const toBodyFixed = (world: ArrayLike<number>, scale: number): Vec3 => {
        const turn: Readonly<Mat3> = earth.orientation;
        // `orientation` is local → world, column-major; its transpose takes world → local.
        return [
          (turn[0] * world[0]! + turn[1] * world[1]! + turn[2] * world[2]!) * scale,
          (turn[3] * world[0]! + turn[4] * world[1]! + turn[5] * world[2]!) * scale,
          (turn[6] * world[0]! + turn[7] * world[1]! + turn[8] * world[2]!) * scale,
        ];
      };

      // Eye-relative inverse: clip z = 0 is reversed-Z's far plane, so the unprojected xyz is the
      // pixel's ray direction (RENDERER.md, far-point form).
      const inverse = mat4d.inverse(rebaseViewProj(view.slab.vp, eye));
      const farPoint = (u: number, v: number): Float64Array =>
        vec4d.transformMat4([u * 2 - 1, 1 - v * 2, 0, 1], inverse) as Float64Array;
      const base = farPoint(0, 0);
      const acrossU = farPoint(1, 0);
      const acrossV = farPoint(0, 1);
      const centre = farPoint(0.5, 0.5);
      // The near-plane point is finite and in front of the eye: it fixes the homogeneous sign.
      const near = vec4d.transformMat4([0, 0, 1, 1], inverse);
      const facing =
        (centre[0]! * near[0]! + centre[1]! * near[1]! + centre[2]! * near[2]!) * near[3]!;
      const scale = (facing < 0 ? -1 : 1) / Math.hypot(centre[0]!, centre[1]!, centre[2]!);
      const span = (to: Float64Array): number[] => [
        to[0]! - base[0]!,
        to[1]! - base[1]!,
        to[2]! - base[2]!,
      ];

      const simSeconds = ctx.snapshot.simDays * SECONDS_PER_DAY;
      const depth = sampledDepthBinding(
        view.sampledDepth,
        ctx.bodyPose,
        ctx.snapshot.renderTargets,
      );
      const frame: AuroraFrame = {
        rayBase: toBodyFixed(base, scale),
        rayAcrossU: toBodyFixed(span(acrossU), scale),
        rayAcrossV: toBodyFixed(span(acrossV), scale),
        camPosKm: toBodyFixed(
          [
            eye[0] - earth.positionMpc[0],
            eye[1] - earth.positionMpc[1],
            eye[2] - earth.positionMpc[2],
          ],
          1 / SCALE_UNITS.KM_TO_MPC,
        ),
        opacity: fade,
        depth: depth.frame,
        // The scene clock, never the wall clock: `curtainLoopAt` says why.
        loop: curtainLoopAt(simSeconds, CURTAIN_FLIPBOOK.alongKm),
        band: bandMotionAt(simSeconds, BAND_WIDTH_CELLS * BAND_CELL_KM),
        debugView: state.settings.aurora.debugView,
        sheet: state.settings.aurora.sheet,
      };
      drawAurora(pass, aurora, auroraUniformValues(frame, band, runtime.ovalFrames), {
        sceneDepth: depth.view,
        band,
      });
    },
  });
}
