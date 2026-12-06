/**
 * extinctionKRgb — A_λ/A_V per sRGB channel for a given R_V: Cardelli, Clayton & Mathis 1989
 * (ApJ 345, 245) eq. 3a/3b, the optical branch, valid for 1.1 ≤ x ≤ 3.3 µm⁻¹. τ_V is A_V, so a
 * shader's transmittance is exp(−τ_V · k).
 */
import type { Vec3 } from '../../../packages/shared/src/@types/math/Vec3';

// The sRGB primaries' dominant wavelengths in µm; G is CCM89's V (x = 1.82), so k_G = 1.
const CHANNEL_WAVELENGTHS_UM: Readonly<Vec3> = [0.611, 1 / 1.82, 0.464];

// Coefficients of y⁰ … y⁷, y = x − 1.82.
const A_COEFFS = [1, 0.17699, -0.50447, -0.02427, 0.72085, 0.01979, -0.7753, 0.32999];
const B_COEFFS = [0, 1.41338, 2.28305, 1.07233, -5.38434, -0.62251, 5.3026, -2.09002];

export function extinctionKRgb(rv: number): Vec3 {
  const [r, g, b] = CHANNEL_WAVELENGTHS_UM.map((lambdaUm) => {
    const y = 1 / lambdaUm - 1.82;
    const horner = (coeffs: readonly number[]) =>
      coeffs.reduceRight((sum, coeff) => sum * y + coeff, 0);
    return horner(A_COEFFS) + horner(B_COEFFS) / rv;
  });
  return [r!, g!, b!];
}
