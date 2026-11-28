import { describe, expect, it } from 'vitest';
import { fitLensFront } from '../../../../../src/layers/eye/globe/utils/fitLensFront';

/** A lens as the model shapes it, reduced to two spherical caps: the front (centre zf, radius
 * rf, apex up) and the back (centre zb, radius rb, pole down), sampled at `radii` from the axis. */
function lens(
  front: { z: number; r: number },
  back: { z: number; r: number },
  radii: readonly number[],
): Float32Array {
  return Float32Array.from(
    radii.flatMap((radius) => [
      radius,
      0,
      front.z + Math.sqrt(front.r ** 2 - radius ** 2),
      0,
      radius,
      back.z - Math.sqrt(back.r ** 2 - radius ** 2),
    ]),
  );
}

describe('fitLensFront', () => {
  it("recovers the front sphere and ignores the back's vertices and the equator", () => {
    const radii = Array.from({ length: 40 }, (_, i) => i * 0.11);
    // The model's front (apex -4.253 mm, radius 11.02) and a 5.66 mm back 3.69 mm behind it.
    const fitted = fitLensFront(lens({ z: -15.273, r: 11.02 }, { z: -2.282, r: 5.66 }, radii));
    expect(fitted.centreZMm).toBeCloseTo(-15.273, 3);
    expect(fitted.radiusMm).toBeCloseTo(11.02, 3);
  });
});
