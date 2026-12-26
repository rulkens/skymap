import type { HistogramPass } from '../../@types/sim/HistogramPass';
import { PROPAGATE_DISPATCH } from './propagateDispatch.constant';

/**
 * encodeHistogram — the histogram pass over the trace as it stands. main.cpp zeroes the
 * counts every frame it samples (1181-1184), so each readback is one point-in-time
 * snapshot, never a running total; clearBuffer must run before the compute pass begins.
 */
export function encodeHistogram(encoder: GPUCommandEncoder, histogram: HistogramPass): void {
  encoder.clearBuffer(histogram.countsBuffer);
  const pass = encoder.beginComputePass({ label: 'mcpm-histogram' });
  pass.setPipeline(histogram.pipeline);
  pass.setBindGroup(0, histogram.uniformBindGroup);
  pass.setBindGroup(1, histogram.storageBindGroup);
  pass.setBindGroup(2, histogram.ownBindGroup);
  pass.dispatchWorkgroups(PROPAGATE_DISPATCH.x, PROPAGATE_DISPATCH.y, histogram.gridZ);
  pass.end();
}
