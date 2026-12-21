/**
 * flowCompute — the CF4++ ribbon integrator's pre-HDR dispatch: seed-when-armed
 * then advect/streamline, both into the frame's own encoder — no out-of-band
 * submit; WebGPU inserts the storage barrier between the two compute passes.
 * Gate: the handed value above 0 AND the velocity cube committed, so the ribbons
 * keep advecting through a fade-out instead of freezing when the switch goes off.
 */

import type { ContentCompute } from '../../../../@types/engine/frame/ContentCompute';
import { defineContentCompute } from '../../../../services/engine/frame/defineContentCompute';
import type { FlowRuntime } from '../../@types/FlowRuntime';
import { slotReady } from '../../../../services/loading/slotReady';
import { dispatchFlow } from '../render/dispatch/dispatchFlow';

export function flowCompute(runtime: FlowRuntime): ContentCompute<'flow'> {
  return defineContentCompute({
    name: 'flow',
    scope: 'once',
    fade: 'flow',
    encodeRenderers: () => ({ flow: slotReady(runtime.slot) ? runtime.renderer : null }),
    encode(encoder, ctx, state, claimTimestampWrites, { flow }, fade) {
      if (fade === 0 || flow === null) return;
      dispatchFlow(
        encoder,
        flow,
        runtime.sim,
        state.settings.flow,
        ctx.snapshot.nowMs,
        claimTimestampWrites,
      );
    },
  });
}
