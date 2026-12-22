/** The fluid rebuild's progress across frames; `key` is null while no run is under way. */
export type FieldFluidRun = {
  /** The `ismMap` row key the run belongs to: a different key restarts at step 0. */
  key: readonly unknown[] | null;
  /** The next step to dispatch. */
  next: number;
  /** Measured GPU ms per step, null until a chunk past the seed has resolved. */
  msPerStep: number | null;
  /** True from a chunk's submit until its queue work resolves: at most one chunk is ever outstanding. */
  inFlight: boolean;
  /** Called when a chunk resolves, because the engine renders on demand and a still scene would never run the next one. */
  readonly requestRender: () => void;
};
