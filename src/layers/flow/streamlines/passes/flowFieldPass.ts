/**
 * flowFieldPass — CF4++ peculiar-velocity ribbons, additive into HDR. It draws
 * only the trails the pre-HDR compute row (`flowCompute`) already integrated
 * this frame; it owns no compute work itself.
 */

import type { ContentPass } from '../../../../@types/engine/frame/ContentPass';
import { defineContentPass } from '../../../../services/engine/frame/defineContentPass';
import type { FlowRuntime } from '../../@types/FlowRuntime';
import { slotReady } from '../../../../services/loading/slotReady';
import { drawFlowRibbons } from '../render/draw/drawFlowRibbons';

export function flowFieldPass(runtime: FlowRuntime): ContentPass<'flow'> {
  return defineContentPass({
    name: 'flow',
    fade: 'flow',

    drawRenderers: () => ({ flow: runtime.renderer }),

    // No cube committed → nothing to draw, even mid-fade.
    enabled: () => slotReady(runtime.slot),

    draw(pass, view, _ctx, state, { flow }, fade) {
      drawFlowRibbons(pass, flow, runtime.sim, view.vp, view.viewportPx, state.settings.flow, fade);
    },
  });
}
