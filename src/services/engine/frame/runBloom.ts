/**
 * runBloom — the frame's bloom step: fills `encodeBloom`'s inputs from the
 * engine (the `renderTargets` rows, their clears and allocated sizes, the bloom
 * and film settings, the `'bloom'` timing slot). The pass sequence itself lives
 * in `encodeBloom`, which the eye bench calls with its own targets.
 */

import type { GpuTimingService } from '../../../@types/gpu/timing/GpuTimingService';
import type { FrameView } from '../../../@types/engine/frame/FrameView';
import type { EngineState } from '../../../@types/engine/state/EngineState';
import { encodeBloom } from '../../gpu/passes/encodeBloom';
import { bloomSrcTexelSize } from './passes/bloomSrcTexelSize';
import { clearValueOf } from '../../../utils/gpu/clearValueOf';

export function runBloom(
  encoder: GPUCommandEncoder,
  ctx: FrameView,
  state: EngineState,
  timing: GpuTimingService,
): void {
  // `settings.bloom.enabled` already gated this step out of the program; this
  // only guards a pre-bootstrap or torn-down pyramid.
  const pyramid = state.gpu.bloomPyramid;
  if (pyramid === null) return;
  const targets = ctx.snapshot.renderTargets;
  encodeBloom(encoder, {
    pyramid,
    viewOf: (id) => targets.viewOf(id),
    clearOf: (id) => clearValueOf(targets.specOf(id), state),
    texelOf: (id) => bloomSrcTexelSize(ctx, id),
    threshold: state.settings.bloom.threshold,
    strength: state.settings.bloom.strength,
    film: state.settings.film,
    timestamps: timing.descriptorFor('bloom'),
  });
}
