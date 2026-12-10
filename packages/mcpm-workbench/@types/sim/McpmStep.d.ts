import type { GridBox } from '../grid/GridBox';

/**
 * Everything one propagate + decay pair needs. The harness picks the pipelines (normal,
 * warm-up or frozen deposit) and the ping-pong side of each bind group.
 */
export type McpmStep = {
  readonly propagatePipeline: GPUComputePipeline;
  readonly decayPipeline: GPUComputePipeline;
  readonly uniformBuffer: GPUBuffer;
  readonly uniformBindGroup: GPUBindGroup;
  readonly propagateBindGroup: GPUBindGroup;
  readonly decayBindGroup: GPUBindGroup;
  readonly box: GridBox;
  readonly nDataPoints: number;
  readonly nAgents: number;
  readonly iteration: number;
  /**
   * The histogram pass. Its group(0) is `uniformBindGroup` above, reused
   * as-is (histogram.wesl's header explains why it can't have its own
   * full-size uniform); group(1)/group(2) are STATIC (unlike propagate/decay's
   * ping-ponged pair) — neither trace, the agent lanes, nor the
   * histogram/densities buffers swap sides.
   */
  readonly histogramPipeline: GPUComputePipeline;
  readonly histogramFlagsBuffer: GPUBuffer;
  readonly histogramCountsBuffer: GPUBuffer;
  readonly histogramStorageBindGroup: GPUBindGroup;
  readonly histogramOwnBindGroup: GPUBindGroup;
};
