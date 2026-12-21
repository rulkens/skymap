/**
 * The curtain strip's fluid state on a staggered grid: `width` cells along the curtain (periodic),
 * `height` cells across it (a wall at each side). Lengths are in cells and velocities in cells per
 * step, so the solver carries no time step. The solver replaces the three arrays each step.
 */
export type CurtainFluid = {
  readonly width: number;
  readonly height: number;
  /** Along-curtain velocity on each cell's low-x face: `width * height`. */
  along: Float64Array;
  /** Across-curtain velocity on each cell's low-y face: `width * (height + 1)`; the two wall rows stay 0. */
  across: Float64Array;
  /** Electron flux at cell centres, 0..1: `width * height`. */
  flux: Float64Array;
};
