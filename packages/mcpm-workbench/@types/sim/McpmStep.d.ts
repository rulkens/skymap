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
  /** The scale the stored trace carries over the true one (traceScale); trace adds carry it too. */
  readonly traceScale: number;
  /** False on a frozen step: the deposit holds still, so there is nothing to blur. */
  readonly decays: boolean;
};
