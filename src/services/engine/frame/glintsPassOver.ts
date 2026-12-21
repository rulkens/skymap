/**
 * glintsPassOver — the sub-pixel bodies of one roster as additive glints through the owner's
 * own glint renderer, on `bodyGlintsPass`'s terms: the same brightness, the same far dissolve,
 * the same NEAR0 step, camera-relative anchors paired with a rebased vp (the f64 seam). No
 * `drawPick`: glints stay unpicked.
 */

import type { ContentPass } from '../../../@types/engine/frame/ContentPass';
import type { BodyGlintRenderer } from '../../gpu/renderers/bodies/@types/BodyGlintRenderer';
import { drawBodyGlints } from '../../gpu/renderers/bodies/render/draw/drawBodyGlints';
import { defineContentPass } from './defineContentPass';
import { sceneBodyPartition } from './sceneBodyPartition';
import { sceneBodyStates } from './sceneBodyStates';
import { bodyGlintBackdropFade } from '../../../utils/scene/bodyGlintBackdropFade';
import { bodyGlintsOf } from '../../../utils/scene/bodyGlintsOf';
import { rebaseViewProj } from '../../../utils/camera/projection/rebaseViewProj';
import { narrowMat4 } from '../../../utils/math/narrowMat4';

export function glintsPassOver(
  name: string,
  roster: ReadonlySet<string>,
  renderer: BodyGlintRenderer,
): ContentPass {
  return defineContentPass({
    name,

    drawRenderers: () => ({ renderer: renderer }),

    enabled(state, ctx, _view) {
      if (bodyGlintBackdropFade(ctx.drawCamPos, sceneBodyStates(state, ctx)) <= 0) return false;
      return sceneBodyPartition(state, ctx, roster, () => false).glints.length > 0;
    },

    draw(pass, view, ctx, state, { renderer }) {
      const { glints } = sceneBodyPartition(state, ctx, roster, () => false);
      const states = sceneBodyStates(state, ctx);
      const camPos = view.camPos;
      const instances = bodyGlintsOf(glints, {
        states,
        camPosMpc: camPos,
        pxPerRad: ctx.drawPxPerRad,
        backdropFade: bodyGlintBackdropFade(camPos, states),
      });
      if (instances.length === 0) return;
      const rebasedVp = narrowMat4(rebaseViewProj(view.slab.vp, camPos));
      drawBodyGlints(pass, renderer, instances, rebasedVp, view.viewportPx, ctx.drawPxPerRad);
    },
  });
}
