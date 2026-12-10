import type { McpmParams } from '../../@types/sim/McpmParams';
import { DECAY_WG_EDGE } from './decayWgEdge.constant';
import type { McpmStep } from '../../@types/sim/McpmStep';
import { PROPAGATE_DISPATCH } from './propagateDispatch.constant';
import { propagateRunCount } from './propagateRunCount';
import { writeMcpmUniforms } from './writeMcpmUniforms';

/**
 * encodeStep — one simulation iteration: propagate over the agents, then decay
 * over the grid, then the histogram pass over the (now-decayed) trace, in
 * that order (main.cpp:1105, 1159, 1178). All three dispatches share one
 * compute pass; WebGPU orders dispatches within a pass, so decay cannot
 * observe a half-written deposit field, and the histogram pass reads the
 * SAME trace values decay just wrote in place.
 */
export function encodeStep(
  device: GPUDevice,
  encoder: GPUCommandEncoder,
  step: McpmStep,
  params: McpmParams,
  sampleRandomly: boolean,
): void {
  const { box } = step;
  writeMcpmUniforms(device, step, params);

  // The histogram pass's own tiny uniform — everything else the histogram pass needs (nDataPoints,
  // world dims) is already in the McpmUniforms write above; group(0) reuses it as-is.
  device.queue.writeBuffer(step.histogramFlagsBuffer, 0, new Int32Array([sampleRandomly ? 1 : 0]));
  // main.cpp zeroes density_histogram every frame it samples (1181-1184), then dispatches:
  // each step's counts are one point-in-time snapshot, never a running total across steps.
  // clearBuffer is an encoder-level command — must run before the compute pass begins.
  encoder.clearBuffer(step.histogramCountsBuffer);

  const perSlice =
    PROPAGATE_DISPATCH.x * PROPAGATE_DISPATCH.y * PROPAGATE_DISPATCH.invocationsPerGroup;
  // Whole slices under the truncation quirk; otherwise the last one is partial and the
  // kernel's idx guard idles its tail.
  const gridZ = Math.ceil(propagateRunCount(step.nDataPoints + step.nAgents) / perSlice);

  const pass = encoder.beginComputePass({ label: 'mcpm-step' });
  pass.setBindGroup(0, step.uniformBindGroup);

  pass.setPipeline(step.propagatePipeline);
  pass.setBindGroup(1, step.propagateBindGroup);
  pass.dispatchWorkgroups(PROPAGATE_DISPATCH.x, PROPAGATE_DISPATCH.y, gridZ);

  pass.setPipeline(step.decayPipeline);
  pass.setBindGroup(1, step.decayBindGroup);
  pass.dispatchWorkgroups(
    box.dims[0] / DECAY_WG_EDGE,
    box.dims[1] / DECAY_WG_EDGE,
    box.dims[2] / DECAY_WG_EDGE,
  );

  // main.cpp recomputes grid_z with the identical formula for this pass (its own
  // 'active_agents + data_count' quantity), so it shares propagate's dispatch shape and
  // gridZ exactly — the kernel's own idx guard makes the (mostly-idle) coverage safe.
  pass.setPipeline(step.histogramPipeline);
  pass.setBindGroup(0, step.uniformBindGroup); // group(0) is McpmUniforms, reused as-is
  pass.setBindGroup(1, step.histogramStorageBindGroup);
  pass.setBindGroup(2, step.histogramOwnBindGroup);
  pass.dispatchWorkgroups(PROPAGATE_DISPATCH.x, PROPAGATE_DISPATCH.y, gridZ);

  pass.end();
}
