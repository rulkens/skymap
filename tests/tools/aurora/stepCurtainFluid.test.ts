import { describe, expect, it } from 'vitest';

import type { CurtainFluid } from '../../../tools/aurora/@types/CurtainFluid';
import { createCurtainFluid } from '../../../tools/aurora/createCurtainFluid';
import { stepCurtainFluid } from '../../../tools/aurora/stepCurtainFluid';

const WIDTH = 64;
const HEIGHT = 32;
const STEPS = 6;

function steppedFluid(): CurtainFluid {
  const fluid = createCurtainFluid(WIDTH, HEIGHT, 3, 7);
  for (let step = 0; step < STEPS; step += 1) stepCurtainFluid(fluid);
  return fluid;
}

/** The field shifted `shift` columns along the periodic axis. */
function rolled(field: Float64Array, shift: number): Float64Array {
  const out = new Float64Array(field.length);
  for (let cell = 0; cell < field.length; cell += 1) {
    const row = Math.floor(cell / WIDTH);
    out[row * WIDTH + ((cell + shift) % WIDTH)] = field[cell]!;
  }
  return out;
}

function largestGap(first: Float64Array, second: Float64Array): number {
  return first.reduce((gap, value, cell) => Math.max(gap, Math.abs(value - second[cell]!)), 0);
}

describe('stepCurtainFluid', () => {
  it('leaves the velocity divergence-free in every cell, the seam column included', () => {
    const { along, across } = steppedFluid();
    let largest = 0;
    for (let row = 0; row < HEIGHT; row += 1) {
      for (let col = 0; col < WIDTH; col += 1) {
        const divergence =
          along[row * WIDTH + ((col + 1) % WIDTH)]! -
          along[row * WIDTH + col]! +
          across[(row + 1) * WIDTH + col]! -
          across[row * WIDTH + col]!;
        largest = Math.max(largest, Math.abs(divergence));
      }
    }
    // The shear runs at 1 cell per step, so this is ten digits below the flow.
    expect(largest).toBeLessThan(1e-10);
  });

  it('has no seam: starting a quarter turn round the strip gives the same flow, turned', () => {
    const shift = WIDTH / 4;
    const turned = createCurtainFluid(WIDTH, HEIGHT, 3, 7);
    turned.along = rolled(turned.along, shift);
    turned.across = rolled(turned.across, shift);
    turned.flux = rolled(turned.flux, shift);
    for (let step = 0; step < STEPS; step += 1) stepCurtainFluid(turned);

    const plain = steppedFluid();
    expect(largestGap(turned.flux, rolled(plain.flux, shift))).toBeLessThan(1e-9);
    expect(largestGap(turned.along, rolled(plain.along, shift))).toBeLessThan(1e-9);
    // And the flow has actually rolled up, so the comparison is not of two untouched sheets.
    expect(largestGap(plain.flux, rolled(plain.flux, 1))).toBeGreaterThan(1e-4);
  });
});
