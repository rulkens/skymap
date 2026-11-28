/** GPU time of one render pass, from timestamp queries, averaged over recent frames. */
export type GpuPassTimer = {
  readonly timestampWrites: GPURenderPassTimestampWrites;
  /** After the timed pass ends, in the same encoder. */
  readonly resolve: (encoder: GPUCommandEncoder) => void;
  /** After the submit that carried `resolve`. */
  readonly collect: () => void;
  /** Milliseconds, or null before the first reading. */
  readonly averageMs: () => number | null;
  /** Milliseconds of the latest reading alone, or null before the first. */
  readonly lastMs: () => number | null;
};
