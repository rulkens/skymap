import type { McpmParams } from '../../@types/sim/McpmParams';
import { decayDispatch } from './decayDispatch';
import type { McpmStep } from '../../@types/sim/McpmStep';
import { PROPAGATE_DISPATCH } from './propagateDispatch.constant';
import { propagateRunCount } from './propagateRunCount';
import { PROPAGATE_ROWS_PER_SLICE } from './propagateRowsPerSlice.constant';
import { writeMcpmUniforms } from './writeMcpmUniforms';

/**
 * encodeStep — one simulation iteration: propagate over the agents, then decay over the
 * grid (main.cpp:1105, 1159), in one compute pass; WebGPU orders dispatches within a pass,
 * so decay cannot observe a half-written deposit field. A frozen step skips the decay; the
 * trace's decay is the harness's lazy flush (traceScale), never a step's. The fork's per-frame histogram pass runs only when read
 * (encodeHistogram), on the same post-step state.
 */
export function encodeStep(
  device: GPUDevice,
  encoder: GPUCommandEncoder,
  step: McpmStep,
  params: McpmParams,
): void {
  const { box } = step;
  writeMcpmUniforms(device, step, params);

  // Whole slices under the truncation quirk; otherwise the last one is partial and the
  // kernel's idx guard idles its tail.
  const gridZ = Math.ceil(
    propagateRunCount(step.nDataPoints + step.nAgents) / PROPAGATE_ROWS_PER_SLICE,
  );

  const pass = encoder.beginComputePass({ label: 'mcpm-step' });
  pass.setBindGroup(0, step.uniformBindGroup);

  pass.setPipeline(step.propagatePipeline);
  pass.setBindGroup(1, step.propagateBindGroup);
  pass.dispatchWorkgroups(PROPAGATE_DISPATCH.x, PROPAGATE_DISPATCH.y, gridZ);

  if (step.decays) {
    pass.setPipeline(step.decayPipeline);
    pass.setBindGroup(1, step.decayBindGroup);
    pass.dispatchWorkgroups(...decayDispatch(box.dims));
  }

  pass.end();
}
