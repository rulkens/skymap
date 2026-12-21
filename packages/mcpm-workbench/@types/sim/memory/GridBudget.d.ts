import type { SimBufferBytes } from './SimBufferBytes';

/**
 * GridBudget — `planGridBudget`'s verdict on a grid + agent configuration,
 * produced BEFORE any allocation. `perBufferBytes` is each buffer alone, the
 * unit WebGPU's per-buffer limits apply to.
 */
export type GridBudget = {
  readonly perBufferBytes: SimBufferBytes;
  /** null when the configuration fits; otherwise names the offending buffer. */
  readonly refusal: {
    readonly buffer: string;
    readonly requestedBytes: number;
    readonly limitBytes: number;
    readonly maxLongAxis: number;
  } | null;
};
