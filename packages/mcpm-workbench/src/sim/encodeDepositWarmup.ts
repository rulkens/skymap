import type { McpmStep } from '../../@types/sim/McpmStep';
import { DECAY_WG_EDGE } from './decayWgEdge.constant';
import { PROPAGATE_DISPATCH } from './propagateDispatch.constant';

/**
 * encodeDepositWarmup — one deposit-only iteration of the frozen-deposit spike: the
 * catalog lanes of propagate, then decay's blur with the trace untouched. The caller
 * writes nAgents = 0 into the uniforms, so propagate's idx guard stops at the catalog.
 * The dispatch COVERS every catalog point: encodeStep's truncation would drop a tail of
 * up to 99,999 of them with no agents behind it.
 */
export function encodeDepositWarmup(encoder: GPUCommandEncoder, step: McpmStep): void {
  const { box } = step;
  const perSlice =
    PROPAGATE_DISPATCH.x * PROPAGATE_DISPATCH.y * PROPAGATE_DISPATCH.invocationsPerGroup;

  const pass = encoder.beginComputePass({ label: 'mcpm-deposit-warmup' });
  pass.setBindGroup(0, step.uniformBindGroup);

  pass.setPipeline(step.propagatePipeline);
  pass.setBindGroup(1, step.propagateBindGroup);
  pass.dispatchWorkgroups(
    PROPAGATE_DISPATCH.x,
    PROPAGATE_DISPATCH.y,
    Math.ceil(step.nDataPoints / perSlice),
  );

  pass.setPipeline(step.decayPipeline);
  pass.setBindGroup(1, step.decayBindGroup);
  pass.dispatchWorkgroups(
    box.dims[0] / DECAY_WG_EDGE,
    box.dims[1] / DECAY_WG_EDGE,
    box.dims[2] / DECAY_WG_EDGE,
  );

  pass.end();
}
