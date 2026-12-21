/**
 * Everything the GPU bake starts from, drawn from the parameters on the CPU: every random choice
 * is made here, so the bake itself is arithmetic. Lengths are cells.
 */
export type BandSeed = {
  /** The curtain lines as dense points, x and y per point, every line after the last. A line
   *  takes a multiple of four slots: its points, then padding (`bandLinePoints`). */
  readonly points: Float32Array<ArrayBuffer>;
  /** Four floats per point: its label (km along the line as seeded, which the pleats ride on),
   *  its brightness, its curtain's width there in cells (the soft body's standard deviation), and
   *  its link: 1 when a segment runs on to the next point, 0 at a line's last point, -1 for
   *  padding. */
  readonly attributes: Float32Array<ArrayBuffer>;
  /** Four floats per vortex: centre x and y, core radius, and its fastest swirl in cells per
   *  solver step, signed by the way it turns. At most `BAND_MAX_VORTICES`. */
  readonly vortices: Float32Array<ArrayBuffer>;
  /** The fine fluid's own (`BandBakeParams`), and the seed its noise is hashed from. */
  readonly seed: number;
  readonly fluidSteps: number;
  readonly fluidShear: number;
  readonly fluidPerturbation: number;
  /** The narrowest a curtain's dye is laid, cells: `attributes` holds brightness dimmed against it. */
  readonly narrowCells: number;
  /** Cells per solver step. */
  readonly shearSpeed: number;
  readonly stepsPerStage: number;
};
