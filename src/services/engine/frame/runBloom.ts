/**
 * runBloom — the frame's bloom step: fills `encodeBloom`'s inputs from the
 * engine (the `renderTargets` rows, their clears and allocated sizes, the bloom
 * and film settings, the `'bloom'` timing slot). The executor hands it the ready renderers. The pass sequence itself lives
 * in `encodeBloom`, which the eye bench calls with its own targets.
 */

import type { GpuTimingService } from '../../../@types/gpu/timing/GpuTimingService';
import type { FrameView } from '../../../@types/engine/frame/FrameView';
import type { ReadyBloom } from '../../../@types/rendering/ReadyBloom';
import type { EngineState } from '../../../@types/engine/state/EngineState';
import { encodeBloom } from '../../gpu/renderers/bloom/render/encode/encodeBloom';
import { bloomSrcTexelSize } from './passes/bloomSrcTexelSize';
import { clearValueOf } from '../../../utils/gpu/clearValueOf';

export function runBloom(
  encoder: GPUCommandEncoder,
  ctx: FrameView,
  state: EngineState,
  timing: GpuTimingService,
  renderers: ReadyBloom,
): void {
  const targets = ctx.snapshot.renderTargets;
  encodeBloom(encoder, renderers.bloom, {
    filmPasses: renderers.film,
    viewOf: (id) => targets.viewOf(id),
    clearOf: (id) => clearValueOf(targets.specOf(id), state),
    texelOf: (id) => bloomSrcTexelSize(ctx, id),
    threshold: state.settings.bloom.threshold,
    strength: state.settings.bloom.strength,
    film: state.settings.film,
    timestamps: timing.descriptorFor('bloom'),
  });
}
