import type { PressureLevel } from './PressureLevel';

/** One staggered grid the bake solves a flow on: the band's, or the fine fluid's. */
export type BandGrid = {
  /** Cells along the band and across it. */
  readonly size: readonly [number, number];
  /** `Flow` in `shaders/aurora/bandBake/flow.wesl`, with this grid's size. */
  readonly flow: GPUBuffer;
  /** The pressure pyramid, finest first. */
  readonly levels: readonly PressureLevel[];
  /** The flow in the first; the second is what a step hands to the projection. */
  readonly velocity: readonly [GPUBuffer, GPUBuffer];
};
