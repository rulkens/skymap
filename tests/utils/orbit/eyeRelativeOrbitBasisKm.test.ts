/**
 * eyeRelativeOrbitBasisKm — the packed basis must rebuild a known orbit point
 * eye-relative in kilometres: eye and centre far from the origin so a wrong
 * subtraction order or a missed unit change cannot pass.
 */

import { describe, expect, it } from 'vitest';

import { eyeRelativeOrbitBasisKm } from '../../../src/utils/orbit/eyeRelativeOrbitBasisKm';
import { SCALE_UNITS } from '../../../src/data/scaleUnits';
import type { Vec3 } from '../../../packages/shared/src/@types/math/Vec3';

const KM = SCALE_UNITS.KM_TO_MPC;

describe('eyeRelativeOrbitBasisKm', () => {
  it('rebuilds C + A − eye in kilometres at the requested row', () => {
    const eye: Vec3 = [10 * KM, -4 * KM, 7 * KM];
    const C: Vec3 = [12 * KM, -3 * KM, 7.5 * KM];
    const A: Vec3 = [3 * KM, 0, 0];
    const B: Vec3 = [0, 2 * KM, 0];
    const out = {
      occCentre: new Float32Array(8).fill(NaN),
      occMajor: new Float32Array(8).fill(NaN),
      occMinor: new Float32Array(8).fill(NaN),
    };
    eyeRelativeOrbitBasisKm(
      { eyeMpc: eye, centerMpc: C, semiMajorMpc: A, semiMinorMpc: B },
      out,
      1,
    );

    const x = [0, 1, 2].map(
      (i) => out.occCentre[4 + i]! + 1 * out.occMajor[4 + i]! + 0.5 * out.occMinor[4 + i]!,
    );
    expect(x[0]).toBeCloseTo(5, 4); // (12 + 3 − 10) km
    expect(x[1]).toBeCloseTo(2, 4); // (−3 + 1 + 4) km
    expect(x[2]).toBeCloseTo(0.5, 4);
    // Only row 1 is written, and its pad lane stays untouched.
    expect(out.occCentre[0]).toBeNaN();
    expect(out.occCentre[7]).toBeNaN();
  });
});
