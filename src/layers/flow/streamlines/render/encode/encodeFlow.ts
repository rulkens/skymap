import type { EncodeFn } from '../../../../../@types/rendering/EncodeFn';
import type { ClaimTimestampWrites } from '../../../../../@types/gpu/timing/ClaimTimestampWrites';
import type { FlowSettings } from '../../../@types/FlowSettings';
import type { FlowFieldDef } from '../../@types/FlowFieldDef';
import type { FlowSim } from '../../@types/FlowSim';
import { writeUniforms } from '../../../../../utils/gpu/writeUniforms';
import { FLOW_INTEGRATOR_LAYOUT } from '../../data/flowUniformLayouts';
import { HEAD_SPEED_SCALE } from '../../data/flowFieldConstants';
import { FLOW_MODE_CODE } from '../../data/flowModeCode';
import { FLOW_WORKGROUP_SIZE } from '../../data/flowWorkgroupSize';
import { clampFlowParams } from '../../utils/clampFlowParams';
import { flowFrameDeltaSec } from '../../utils/flowFrameDeltaSec';
import { flowFieldGpu } from '../../utils/flowFieldGpu';

/**
 * The seed pass when a reseed is pending (then cleared), then the integrator for `flow.mode`,
 * into the frame's own encoder (no out-of-band submit; WebGPU puts the storage barrier between
 * the passes). `nowMs` is the real clock: speed and lifetime read in seconds whatever the frame
 * rate. One `integratorUniforms` write serves both passes (seed reads only n / frame / bias).
 * The step's timing slot goes on the INTEGRATE pass, the one that runs every call: the seed's
 * would overwrite the same two query indices on a reseed frame. No-op until a cube is uploaded.
 */
export const encodeFlow: EncodeFn<FlowFieldDef, [sim: FlowSim, settings: FlowSettings, nowMs: number, claimTimestampWrites?: ClaimTimestampWrites]> = (encoder, flow, sim, settings, nowMs, claimTimestampWrites) => {
  const gpu = flowFieldGpu(flow);
  if (gpu === null) return;
  const { device, pipelines, resources } = flow;
  // The store holds raw intent; the knobs are clamped to their GPU-safe bounds here, at the point of use.
  const f = clampFlowParams(settings);
  const n = f.count;

  sim.frame = (sim.frame + 1) >>> 0;
  const dtSec = flowFrameDeltaSec(nowMs, sim.lastNowMs);
  sim.lastNowMs = nowMs;
  sim.phase += dtSec * f.flowSpeed;

  writeUniforms(FLOW_INTEGRATOR_LAYOUT, resources.integratorScratch, {
    dt: dtSec,
    // Already floored at MIN_TRAIL_STEP by clampFlowParams, the one home of the GPU-hang guard.
    trailStep: f.trail,
    // Grid units to march this frame; the shader's `toGo = min(headStep, trailStep * TRAIL)`
    // caps a long dtSec after a stall, which is what makes a variable headStep safe.
    headStep: f.flowSpeed * HEAD_SPEED_SCALE * dtSec,
    n,
    frame: sim.frame,
    mode: FLOW_MODE_CODE[f.mode],
    bias: f.densityBias,
    wander: f.wander,
  });
  device.queue.writeBuffer(
    resources.integratorUniforms,
    0,
    resources.integratorScratch as GPUAllowSharedBufferSource,
  );

  const dispatchCount = Math.ceil(n / FLOW_WORKGROUP_SIZE);

  if (sim.reseed.consume()) {
    const seedPass = encoder.beginComputePass();
    seedPass.setPipeline(pipelines.seed);
    seedPass.setBindGroup(0, gpu.computeGroup);
    seedPass.dispatchWorkgroups(dispatchCount);
    seedPass.end();
  }

  const pass = encoder.beginComputePass({ ...(claimTimestampWrites?.() ?? {}) });
  pass.setPipeline(f.mode === 'streamline' ? pipelines.streamline : pipelines.advect);
  pass.setBindGroup(0, gpu.computeGroup);
  pass.dispatchWorkgroups(dispatchCount);
  pass.end();
};
