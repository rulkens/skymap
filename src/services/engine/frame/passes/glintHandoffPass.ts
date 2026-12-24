import type { ContentPass } from '../../../../@types/engine/frame/ContentPass';
import { bodyGlintBackdropFade } from '../../../../utils/scene/bodyGlintBackdropFade';
import { subjectOccludedByBodies } from '../../../../utils/occlusion/subjectOccludedByBodies';
import { bodyGlintsOf } from '../../../../utils/scene/bodyGlintsOf';
import { glintHandoffBodies } from '../glintHandoffBodies';
import { passDef } from '../passDef';
import { drawBodyGlintPoints } from '../drawBodyGlintPoints';
import { sceneOccluderBodies } from '../sceneOccluderBodies';
import { sceneBodyStates } from '../sceneBodyStates';

/**
 * glintHandoffPass — the dots that lie OVER a drawn sphere: resolved bodies' fading out as
 * each grows to the dot's size (`bodyGlintHandoff`), and Earth's, whose sphere draws from 1 px.
 * After the `foreground:0` composite: under it, the small dim disc would punch a hole in its
 * own bright dot. So a nearer body is tested here on the CPU. Unresolved bodies stay in each
 * Layer's own glint pass, under the composite. Unpicked: the sphere or mesh takes the click.
 */
export const glintHandoffPass: ContentPass = passDef({
  name: 'glint-handoff',

  drawRenderers: (state) => ({ renderer: state.gpu.glintHandoffRenderer }),

  enabled({ state, ctx }) {
    const states = sceneBodyStates(state, ctx);
    const backdropFade = bodyGlintBackdropFade(ctx.drawCamPos, states);
    if (backdropFade <= 0) return false;
    // Off while every sphere has outgrown its dot, which is most of the time near a body.
    return (
      bodyGlintsOf(glintHandoffBodies(ctx), {
        states,
        camPosMpc: ctx.drawCamPos,
        pxPerRad: ctx.drawPxPerRad,
        backdropFade,
        sizePx: state.settings.starCatalogs.sizePx,
      }).length > 0
    );
  },

  draw({ pass, view, ctx, state, renderers: { renderer } }) {
    const states = sceneBodyStates(state, ctx);
    const occluders = sceneOccluderBodies(state, ctx);
    const inSight = glintHandoffBodies(ctx).filter(
      (body) =>
        !subjectOccludedByBodies({
          subjectMpc: states.get(body.id)!.positionMpc,
          camPosMpc: view.camPos,
          bodies: occluders,
        }),
    );
    drawBodyGlintPoints(pass, renderer, inSight, view, ctx, state);
  },
});
