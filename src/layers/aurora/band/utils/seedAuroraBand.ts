/**
 * seedAuroraBand — the band bake's whole CPU part: the centre lines and the vortices drawn from
 * the seed. Nothing here reads the forecast grid, so one bake serves every forecast. Pure: the
 * same parameters give the same seed.
 */

import type { BandBakeParams } from '../@types/BandBakeParams';
import type { BandSeed } from '../@types/BandSeed';
import { BAND_CELL_KM, BAND_HEIGHT_CELLS, BAND_WIDTH_CELLS } from '../data/auroraBand.constants';
import { bandLinePoints } from './bandLinePoints';
import { bandVortices } from './bandVortices';
import { seedBandSplines } from './seedBandSplines';

export function seedAuroraBand(params: BandBakeParams): BandSeed {
  const splines = seedBandSplines(params, BAND_WIDTH_CELLS, BAND_HEIGHT_CELLS, BAND_CELL_KM);
  const lines = bandLinePoints(splines, params);
  return {
    ...lines,
    seed: params.seed,
    fluidSteps: params.fluidSteps,
    fluidShear: params.fluidShear,
    fluidPerturbation: params.fluidPerturbation,
    narrowCells: params.widthMinKm / BAND_CELL_KM,
    vortices: bandVortices(params, splines),
    shearSpeed: params.shearSpeed,
    stepsPerStage: params.stepsPerStage,
  };
}
