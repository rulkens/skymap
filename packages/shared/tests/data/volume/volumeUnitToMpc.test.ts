import { describe, it, expect } from 'vitest';
import { VOLUME_UNIT_TO_MPC } from '../../../src/data/volume/volumeUnitToMpc';

// Relative error: the factors span 29 decades, so an absolute tolerance would pass anything small.
const relErr = (actual: number, expected: number): number => Math.abs(actual / expected - 1);

describe('VOLUME_UNIT_TO_MPC', () => {
  it('converts each unit', () => {
    expect(VOLUME_UNIT_TO_MPC.Mpc).toBe(1);
    expect(relErr(VOLUME_UNIT_TO_MPC.kpc, 1e-3)).toBeLessThan(1e-15);
    expect(relErr(VOLUME_UNIT_TO_MPC.pc, 1e-6)).toBeLessThan(1e-15);
    expect(relErr(VOLUME_UNIT_TO_MPC.au, 4.848136811e-12)).toBeLessThan(1e-9);
    expect(relErr(VOLUME_UNIT_TO_MPC.km, 3.24077929e-20)).toBeLessThan(1e-9);
    expect(relErr(VOLUME_UNIT_TO_MPC.um, 3.24077929e-29)).toBeLessThan(1e-9);
  });
});
