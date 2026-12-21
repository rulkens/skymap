/**
 * bakeCurtainFlipbook — runs the strip's fluid simulation from its smooth start into turbulence
 * and keeps every `STEPS_PER_FRAME`-th state. The runtime reads early frames for quiet curtains
 * and late ones for active curtains, as the paper does. The grid is finer than the output, so a
 * fold thinner than an output texel still lands as partial brightness.
 */

import type { CurtainFlipbook } from '../@types/aurora/CurtainFlipbook';
import { createCurtainFluid } from './createCurtainFluid';
import { stepCurtainFluid } from './stepCurtainFluid';

const CELL_KM = 0.25;
const SIM_WIDTH = 512;
const SIM_HEIGHT = 128;
/** 1 km: the paper's current sheets are "around one kilometer thick". */
const SHEET_CELLS = 4;
const ALONG_CELLS_PER_TEXEL = 4;
const ACROSS_CELLS_PER_TEXEL = 2;
/** The middle 96 rows: the flux never reaches the walls in the baked span. */
const OUTPUT_HEIGHT = 48;
const FRAMES = 32;
/** 248 steps in all: past about 300 the billows have mixed the sheet away into dim blobs. */
const STEPS_PER_FRAME = 8;
const SEED = 1;

export function bakeCurtainFlipbook(): CurtainFlipbook {
  const width = SIM_WIDTH / ALONG_CELLS_PER_TEXEL;
  const firstRow = (SIM_HEIGHT - OUTPUT_HEIGHT * ACROSS_CELLS_PER_TEXEL) / 2;
  const bytes = new Uint8Array(width * OUTPUT_HEIGHT * FRAMES);
  const fluid = createCurtainFluid(SIM_WIDTH, SIM_HEIGHT, SHEET_CELLS, SEED);
  for (let frame = 0; frame < FRAMES; frame += 1) {
    if (frame > 0) for (let step = 0; step < STEPS_PER_FRAME; step += 1) stepCurtainFluid(fluid);
    for (let row = 0; row < OUTPUT_HEIGHT; row += 1) {
      for (let col = 0; col < width; col += 1) {
        let sum = 0;
        for (let subRow = 0; subRow < ACROSS_CELLS_PER_TEXEL; subRow += 1) {
          const simRow = firstRow + row * ACROSS_CELLS_PER_TEXEL + subRow;
          for (let subCol = 0; subCol < ALONG_CELLS_PER_TEXEL; subCol += 1) {
            sum += fluid.flux[simRow * SIM_WIDTH + col * ALONG_CELLS_PER_TEXEL + subCol]!;
          }
        }
        const mean = sum / (ALONG_CELLS_PER_TEXEL * ACROSS_CELLS_PER_TEXEL);
        bytes[(frame * OUTPUT_HEIGHT + row) * width + col] = Math.round(mean * 255);
      }
    }
  }
  return {
    width,
    height: OUTPUT_HEIGHT,
    frames: FRAMES,
    alongKm: SIM_WIDTH * CELL_KM,
    acrossKm: OUTPUT_HEIGHT * ACROSS_CELLS_PER_TEXEL * CELL_KM,
    bytes,
  };
}
