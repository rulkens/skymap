/** One grid of the bake's multigrid pressure solve (`shaders/aurora/bandBake/pressure.wesl`). */
export type PressureLevel = {
  /** Cells along the band and across it. */
  readonly size: readonly [number, number];
  readonly uniform: GPUBuffer;
  /** Each pass reads one and writes the other; `pressureCycleHeld` says which holds the level. */
  readonly cells: readonly [GPUBuffer, GPUBuffer];
};
