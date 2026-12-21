/**
 * lazarevDeposition — the Lazarev energy deposition rate of auroral electrons at one height, as
 * Lawlor & Genetti 2011 give it (section 2.1, after Lummerzheim 1992). Valid below about 32 keV.
 * The result is relative: only its shape over height and energy is used.
 */

/** @param energyKeV initial electron energy
 *  @param shieldingMassGPerCm2 the atmosphere's column mass above this height
 *  @param densityGPerCm3 the atmosphere's density at this height */
export function lazarevDeposition(
  energyKeV: number,
  shieldingMassGPerCm2: number,
  densityGPerCm3: number,
): number {
  const characteristicMass = 4.6e-6 * energyKeV ** 1.65;
  const depth = shieldingMassGPerCm2 / characteristicMass;
  const interaction =
    4.2 * depth * Math.exp(-depth * depth - depth) + 0.48 * Math.exp(-17.4 * depth ** 1.37);
  return interaction * energyKeV * (densityGPerCm3 / characteristicMass);
}
