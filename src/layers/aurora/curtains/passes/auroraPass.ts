import type { ContentPass } from '../../../../@types/engine/frame/ContentPass';
import type { AuroraRuntime } from '../../@types/AuroraRuntime';
import { SCENE_EARTH } from '../../../../data/bodies/sceneEarth';
import { sampledDepthBinding } from '../../../../services/engine/frame/sampledDepthBinding';
import { sceneBodyStates } from '../../../../services/engine/frame/sceneBodyStates';
import { SECONDS_PER_DAY } from '../../../../data/time/secondsPerDay';
import { passDef } from '../../../../services/engine/frame/passDef';
import { auroraFrameOf } from '../present/auroraFrameOf';
import { deriveAuroraLiveness } from '../present/deriveAuroraLiveness';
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

    enabled: (state, ctx) => deriveAuroraLiveness(runtime, state, ctx),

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
