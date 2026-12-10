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
  /** This step's place in its trace-decay window (traceDecay.wesl); 0 outside frozen mode. */
  readonly traceWindowStep: number;
  /** False on a frozen step that defers the decay to a later step of its window. */
  readonly decays: boolean;
};
