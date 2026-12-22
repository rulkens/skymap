import { mat4d, vec4d } from 'wgpu-matrix';

import type { ContentPass } from '../../../../@types/engine/frame/ContentPass';
import type { AuroraRuntime } from '../../@types/AuroraRuntime';
import { SCENE_EARTH } from '../../../../data/bodies/sceneEarth';
import { sampledDepthBinding } from '../../../../services/engine/frame/sampledDepthBinding';
import { sceneBodyStates } from '../../../../services/engine/frame/sceneBodyStates';
import { SECONDS_PER_DAY } from '../../../../data/time/secondsPerDay';
import { passDef } from '../../../../services/engine/frame/passDef';
import { auroraFrameOf } from '../present/auroraFrameOf';
import { auroraUniformValues } from '../present/auroraUniformValues';
import { drawAurora } from '../render/draw/drawAurora';

/**
 * The auroral curtain raymarch into the reduced-res `aurora` target, on the NEAR0 line after the
 * body composite so `foreground:0`'s depth is complete.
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
      const depth = sampledDepthBinding(
        view.sampledDepth,
        ctx.bodyPose,
        ctx.snapshot.renderTargets,
      );
      const frame = auroraFrameOf({
        vp: view.slab.vp,
        eyeMpc: view.camPos,
        earth,
        simSeconds: ctx.snapshot.simDays * SECONDS_PER_DAY,
        opacity: fade,
        depth: depth.frame,
        debugView: state.settings.aurora.debugView,
        sheet: state.settings.aurora.sheet,
      });
      drawAurora(pass, aurora, auroraUniformValues(frame, band, runtime.ovalFrames), {
        sceneDepth: depth.view,
        band,
      });
    },
  });
}
