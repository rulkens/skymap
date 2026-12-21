/**
 * emissionLineRgb — the linear sRGB colour of one spectral emission line of unit radiance, through
 * CIE 1931 XYZ (the paper's route, section 3.3). The colour matching functions are the
 * multi-lobe Gaussian fit of Wyman, Sloan & Shirley 2013, "Simple Analytic Approximations to the
 * CIE XYZ Color Matching Functions" (JCGT 2(2)), good to about 1%. A pure line lies outside the
 * sRGB gamut, so negative components are clamped to 0.
 */

import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';

/** A Gaussian with one width below its centre and another above. */
function lobe(wavelengthNm: number, centreNm: number, belowNm: number, aboveNm: number): number {
  const offset = (wavelengthNm - centreNm) / (wavelengthNm < centreNm ? belowNm : aboveNm);
  return Math.exp(-0.5 * offset * offset);
}

export function emissionLineRgb(wavelengthNm: number): Vec3 {
  const x =
    1.056 * lobe(wavelengthNm, 599.8, 37.9, 31.0) +
    0.362 * lobe(wavelengthNm, 442.0, 16.0, 26.7) -
    0.065 * lobe(wavelengthNm, 501.1, 20.4, 26.2);
  const y =
    0.821 * lobe(wavelengthNm, 568.8, 46.9, 40.5) + 0.286 * lobe(wavelengthNm, 530.9, 16.3, 31.1);
  const z =
    1.217 * lobe(wavelengthNm, 437.0, 11.8, 36.0) + 0.681 * lobe(wavelengthNm, 459.0, 26.0, 13.8);
  // XYZ (D65) to linear sRGB, IEC 61966-2-1.
  return [
    Math.max(3.2406 * x - 1.5372 * y - 0.4986 * z, 0),
    Math.max(-0.9689 * x + 1.8758 * y + 0.0415 * z, 0),
    Math.max(0.0557 * x - 0.204 * y + 1.057 * z, 0),
  ];
}
