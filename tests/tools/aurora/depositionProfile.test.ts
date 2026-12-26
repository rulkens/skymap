import { describe, expect, it } from 'vitest';

import { depositionProfile } from '../../../tools/aurora/depositionProfile';
import { NRLMSISE00_DENSITY } from '../../../tools/aurora/nrlmsise00Density';

const heights = NRLMSISE00_DENSITY.map(([heightKm]) => heightKm);

function peakIndex(profile: readonly number[]): number {
  return profile.indexOf(Math.max(...profile));
}

describe('depositionProfile', () => {
  // Lawlor & Genetti 2011, figure 7: harder electrons stop lower, from about 150 km at 1 keV
  // to just under 100 km at 20 keV. The bands are as wide as the figure can be read.
  it.each([
    [1, 140, 170],
    [10, 100, 110],
    [20, 92, 100],
  ])('puts the %i keV peak between %i and %i km', (energyKeV, lowKm, highKm) => {
    const peakKm = heights[peakIndex(depositionProfile(NRLMSISE00_DENSITY, [energyKeV]))]!;
    expect(peakKm).toBeGreaterThanOrEqual(lowKm);
    expect(peakKm).toBeLessThanOrEqual(highKm);
  });

  it('falls steadily above the peak of the summed 1 to 20 keV curve, which sits near 100 km', () => {
    const energies = Array.from({ length: 20 }, (_, index) => index + 1);
    const profile = depositionProfile(NRLMSISE00_DENSITY, energies);
    const peak = peakIndex(profile);
    expect(heights[peak]).toBeGreaterThanOrEqual(95);
    expect(heights[peak]).toBeLessThanOrEqual(110);
    const rising = profile
      .slice(peak)
      .findIndex((value, index, above) => value > above[index - 1]!);
    expect(rising).toBe(-1);
  });
});
