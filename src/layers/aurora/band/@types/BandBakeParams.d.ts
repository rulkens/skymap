/**
 * Everything the band bake can be tuned by: with the fixed grid, the bake is a pure function of
 * these. Flat numbers only, since this is also the band slot's request and requests are compared
 * field by field (`sameRequest`). The defaults are `BAND_BAKE_DEFAULTS`.
 */
export type BandBakeParams = {
  /** Redraws every random choice: wiggles, bright stretches, where the vortices sit. */
  readonly seed: number;
  /** How many of the seeded centre lines are kept, in the order `seedBandSplines` declares them. */
  readonly lines: number;
  /** Scales every line's distance from the band's middle, and so how steeply it crosses. */
  readonly slant: number;
  /** Typical distance between neighbouring vortices along a folding line, km. */
  readonly vortexSpacingKm: number;
  /** Typical vortex core radius, km: a fold comes out a few of these across. */
  readonly vortexSizeKm: number;
  /** Typical fastest swirl of a vortex, cells per solver step. */
  readonly vortexSpeed: number;
  /** The smooth shear along the band under the vortices, cells per solver step. */
  readonly shearSpeed: number;
  /** Solver steps between two kept stages: how far the flow runs. */
  readonly stepsPerStage: number;
  /** Fine fluid steps between two kept stages; 0 turns that fluid off, and the dye rides the
   *  band's flow alone. */
  readonly fluidSteps: number;
  /** Half the velocity jump across a curtain's sheet that the fine fluid starts from, in its
   *  cells per step: what rolls the sheet up. */
  readonly fluidShear: number;
  /** The seeded noise the roll-ups grow from, as a share of the shear. */
  readonly fluidPerturbation: number;
  /** A curtain's soft body at its narrowest and at its widest: the standard deviation of its
   *  cross-section, km. */
  readonly widthMinKm: number;
  readonly widthMaxKm: number;
  /** How far along a curtain its width takes to change, km. */
  readonly widthLengthKm: number;
};
