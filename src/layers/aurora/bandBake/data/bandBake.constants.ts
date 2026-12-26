import {
  BAND_CELL_KM,
  BAND_FINE_CELLS,
  BAND_HEIGHT_CELLS,
  BAND_REACH_KM,
  BAND_WIDTH_CELLS,
} from '../../band/data/auroraBand.constants';

/** The band flow's grid and the fine fluid's, cells along the band and across it. */
export const BAND_SIZE = [BAND_WIDTH_CELLS, BAND_HEIGHT_CELLS] as const;
export const BAND_FINE_SIZE = [
  BAND_WIDTH_CELLS * BAND_FINE_CELLS,
  BAND_HEIGHT_CELLS * BAND_FINE_CELLS,
] as const;
/** `BAND_REACH_KM` in band cells. */
export const BAND_REACH_CELLS = BAND_REACH_KM / BAND_CELL_KM;
/** Bytes of one element of the bake's storage arrays: a `vec2<f32>`, and an `f32` or `u32`. */
export const BAND_VEC2_BYTES = 8;
export const BAND_SCALAR_BYTES = 4;
/** The shaders' `@workgroup_size`s (`shaders/aurora/bandBake/io.wesl`). */
export const WORKGROUP = 8;
export const LINE_WORKGROUP = 64;
/** Smoothing passes on the way down a V-cycle, on the way up, and on its coarsest level. */
export const PRE_SWEEPS = 2;
export const POST_SWEEPS = 2;
export const COARSEST_SWEEPS = 8;
/** V-cycles per solver step, and for a seeded flow, which starts further from divergence-free. */
export const STEP_CYCLES = 2;
export const SEED_CYCLES = 6;
/** The fine fluid's steps are small and many: one cycle each holds its eddies, at two thirds
 *  of the bake's time. */
export const FINE_CYCLES = 1;
/** How wide the turn between the band shear's two sides is, cells. */
export const SHEAR_CELLS = 12;
/** The same for the shear layer on a curtain line, fine cells: as thin as the grid holds, since
 *  the eddies that grow fastest are about fourteen of these across. */
export const SHEET_SHEAR_CELLS = 1.5;
/** How far to either side of a line its shear reaches (a Gaussian's standard deviation), cells:
 *  a few of the eddies it rolls up into. */
export const SHEET_REACH_CELLS = 4;
/** Within the wide band of dye a thin bright core, this wide (cells) and this share of a
 *  line's full brightness: what the fluid winds into filaments. */
export const CORE_CELLS = 0.75;
export const CORE_SHARE = 0.5;
/** The fine fluid runs this many stages' worth of steps before the first stage is kept, with
 *  the band's flow held still: the calmest stage already shows the sheets starting to roll,
 *  on lines the band has not yet folded. */
export const LEAD_STAGES = 4;
