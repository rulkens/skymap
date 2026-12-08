import type { GpuCallsPerFrame } from './GpuCallsPerFrame';

/** One pose's GPU calls: `rest` with the camera still, `moving` with it orbiting. */
export type FieldPerfGpuCalls = {
  readonly rest: GpuCallsPerFrame;
  readonly moving: GpuCallsPerFrame;
};
