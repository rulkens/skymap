/**
 * occlusionMaskPass — the occlusion mask of one view: what its foreground puts in front
 * of an overlay, per pixel. Its step must declare `depth: { sample: 'foreground:0' }`.
 * Always on, so its step opens and the target's first-touch clear lands: a view that
 * drew no foreground then holds "nothing in front", never last frame's mask. The draw
 * itself waits for THIS view's `foreground:0`: `renderedTargets` is frame-wide, so on a
 * rig of several views it also says yes to another view's image left in that target.
 * The sampled row is this view's own fact (`sampledDepthFor`).
 */

import { drawOcclusionMask } from '../../../gpu/renderers/occlusionMask/render/draw/drawOcclusionMask';
import { defineContentPass } from '../defineContentPass';
import { sampledDepthOcclusion } from '../sampledDepthOcclusion';

export const occlusionMaskPass = defineContentPass({
  name: 'occlusion-mask',

  drawRenderers: (state) => ({ mask: state.gpu.occlusionMaskRenderer }),

  enabled(state) {
    return state.gpu.occlusionMaskRenderer !== null;
  },

  draw(pass, view, ctx, _state, { mask }) {
    if (view.sampledDepth === undefined || view.sampledDepth.row === null) return;
    const scene = sampledDepthOcclusion(ctx, view);
    if (scene === undefined) return;
    drawOcclusionMask(pass, mask, scene, [ctx.canvasSize.width, ctx.canvasSize.height]);
  },
});
