/**
 * Expected values come from Cardelli, Clayton & Mathis 1989 (ApJ 345, 245), eq. 3a/3b, the
 * optical polynomial a(x) + b(x)/R_V for 1.1 ≤ x ≤ 3.3 µm⁻¹, evaluated at the channels'
 * wavelengths (R 0.611, G 1/1.82, B 0.464 µm). The same polynomial reproduces the paper's
 * Table 3 at R_V 3.1 (U 1.569, R 0.751, I 0.479).
 */
import { describe, expect, it } from 'vitest';

import { extinctionKRgb } from '../../../src/utils/rendering/extinctionKRgb';

describe('extinctionKRgb', () => {
  it.each([
    [3.1, [0.889, 1, 1.24]],
    [5.0, [0.913, 1, 1.15]],
  ])('gives CCM89 A_λ/A_V at R_V %s', (rv, expected) => {
    const k = extinctionKRgb(rv);
    k.forEach((value, i) => expect(Number(value.toPrecision(3))).toBe(expected[i]));
  });

  // G sits at CCM89's V (x = 1.82 µm⁻¹), where a = 1 and b = 0: τ_V is A_V for every R_V.
  it('keeps k_V = 1 whatever R_V', () => {
    expect(extinctionKRgb(2.5)[1]).toBeCloseTo(1, 12);
    expect(extinctionKRgb(5.5)[1]).toBeCloseTo(1, 12);
  });
});
