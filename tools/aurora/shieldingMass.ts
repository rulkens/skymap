/**
 * shieldingMass — the column mass above each row of a density table, in g/cm^2: the integral of
 * density from that height to space. Density is taken as exponential between rows (and above the
 * last one, on the last pair's scale height), which a trapezoid over 20 km rows would overshoot.
 */

const CM_PER_KM = 1e5;

/** @param rows [altitude km, density g/cm^3], ascending in altitude */
export function shieldingMass(rows: readonly (readonly [number, number])[]): number[] {
  const mass = new Array<number>(rows.length).fill(0);
  let above = 0;
  for (let index = rows.length - 2; index >= 0; index -= 1) {
    const [lowKm, lowDensity] = rows[index]!;
    const [highKm, highDensity] = rows[index + 1]!;
    const scaleHeightCm = ((highKm - lowKm) * CM_PER_KM) / Math.log(lowDensity / highDensity);
    if (index === rows.length - 2) {
      above = highDensity * scaleHeightCm;
      mass[index + 1] = above;
    }
    above += (lowDensity - highDensity) * scaleHeightCm;
    mass[index] = above;
  }
  return mass;
}
