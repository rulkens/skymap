import { describe, expect, it } from 'vitest';
import { fitIrisMargin } from '../../../../../src/layers/eye/globe/utils/fitIrisMargin';

/** Vertices round the axis on a torus section: tube centre (a, b), tube radius c, the angles
 * `along` round the tube (0 = pointing out from the axis), six azimuths each. */
function torusRing(a: number, b: number, c: number, along: readonly number[]): Float32Array {
  return Float32Array.from(
    along.flatMap((angle) =>
      [0, 1, 2, 3, 4, 5].flatMap((step) => {
        const azimuth = (step / 6) * 2 * Math.PI;
        const radius = a + c * Math.cos(angle);
        return [radius * Math.cos(azimuth), radius * Math.sin(azimuth), b + c * Math.sin(angle)];
      }),
    ),
  );
}

describe('fitIrisMargin', () => {
  it("recovers the rim's torus from its inner half, split over two primitives", () => {
    // The model's margin: inner radius 2.01 mm at z = -4.345, tube 0.177 mm; only the part
    // nearer the axis than the fit radius is passed through, front arc and back arc apart.
    const front = torusRing(2.185, -4.345, 0.177, [1.6, 1.9, 2.2, 2.5, 2.8, 3.1]);
    const back = torusRing(2.185, -4.345, 0.177, [3.3, 3.6, 3.9, 4.2, 4.6]);
    const flatIris = Float32Array.from([3.5, 0, -3.9, 0, 4.2, -3.95]);
    const margin = fitIrisMargin([front, back, flatIris]);
    expect(margin.centreRadiusMm).toBeCloseTo(2.185, 4);
    expect(margin.centreZMm).toBeCloseTo(-4.345, 4);
    expect(margin.tubeRadiusMm).toBeCloseTo(0.177, 4);
  });

  it('fails loudly on an iris with no margin', () => {
    expect(() => fitIrisMargin([Float32Array.from([3.5, 0, -3.9])])).toThrow(/pupil margin/);
  });
});
