/**
 * The histogram pass's resources. Its group(0) is the sim's uniform bind group, reused as-is
 * (histogram.wesl's header explains why it can't have its own full-size uniform); group(1)
 * and group(2) never swap sides, unlike propagate/decay's ping-ponged pair.
 */
export type HistogramPass = {
  readonly pipeline: GPUComputePipeline;
  readonly uniformBindGroup: GPUBindGroup;
  readonly storageBindGroup: GPUBindGroup;
  readonly ownBindGroup: GPUBindGroup;
  readonly countsBuffer: GPUBuffer;
  /** Propagate's own dispatch depth: main.cpp shapes both passes with one grid_z formula. */
  readonly gridZ: number;
};
