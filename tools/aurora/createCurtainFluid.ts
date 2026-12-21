/**
 * createCurtainFluid — the strip's smooth start, set up for a Kelvin-Helmholtz instability as in
 * the paper (section 2): the flow shears across the centre line, where the electron flux sits as
 * a thin sheet, and a small seeded ripple gives the instability something to grow from.
 */

import type { CurtainFluid } from './@types/CurtainFluid';
import { mulberry32 } from '../../packages/shared/src/utils/random/mulberry32';

/** Cells per step far from the centre line, opposite on the two sides. */
const SHEAR_SPEED = 1;
const RIPPLE_SPEED = 0.02;
const RIPPLE_MODES = 24;

/** @param sheetCells the half-thickness of the shear zone and of the flux sheet (its Gaussian sigma) */
export function createCurtainFluid(
  width: number,
  height: number,
  sheetCells: number,
  seed: number,
): CurtainFluid {
  const random = mulberry32(seed);
  const phases = Array.from({ length: RIPPLE_MODES }, () => random() * 2 * Math.PI);
  const along = new Float64Array(width * height);
  const across = new Float64Array(width * (height + 1));
  const flux = new Float64Array(width * height);
  for (let row = 0; row < height; row += 1) {
    const offset = (row + 0.5 - height / 2) / sheetCells;
    along.fill(SHEAR_SPEED * Math.tanh(offset), row * width, (row + 1) * width);
    flux.fill(Math.exp(-0.5 * offset * offset), row * width, (row + 1) * width);
  }
  for (let row = 1; row < height; row += 1) {
    const offset = (row - height / 2) / sheetCells;
    const envelope = (RIPPLE_SPEED * Math.exp(-offset * offset)) / Math.sqrt(RIPPLE_MODES);
    for (let col = 0; col < width; col += 1) {
      let ripple = 0;
      for (let mode = 0; mode < RIPPLE_MODES; mode += 1) {
        ripple += Math.sin((2 * Math.PI * (mode + 1) * col) / width + phases[mode]!);
      }
      across[row * width + col] = envelope * ripple;
    }
  }
  return { width, height, along, across, flux };
}
