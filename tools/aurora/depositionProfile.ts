/**
 * depositionProfile — the auroral energy deposition rate at each row of a density table, summed
 * with equal weight over the given electron energies (the paper sums 1 to 20 keV, figure 7).
 * Relative units; the caller normalises.
 */

import { lazarevDeposition } from './lazarevDeposition';
import { shieldingMass } from './shieldingMass';

/** @param rows [altitude km, density g/cm^3], ascending in altitude */
export function depositionProfile(
  rows: readonly (readonly [number, number])[],
  energiesKeV: readonly number[],
): number[] {
  const mass = shieldingMass(rows);
  return rows.map(([, density], index) =>
    energiesKeV.reduce((sum, energy) => sum + lazarevDeposition(energy, mass[index]!, density), 0),
  );
}
