import { expect, it } from 'vitest';
import { environmentIrradianceTerms } from '../../../../../src/layers/eye/globe/utils/environmentIrradianceTerms';

// The bake's own formula (packages/eye-bench/scripts/README.md), one channel.
function readmeIrradiance(L: readonly number[], [x, y, z]: readonly number[]): number {
  return (
    0.429043 * L[8]! * (x! * x! - y! * y!) +
    0.743125 * L[6]! * z! * z! +
    0.886227 * L[0]! -
    0.247708 * L[6]! +
    2 * 0.429043 * (L[4]! * x! * y! + L[7]! * x! * z! + L[5]! * y! * z!) +
    2 * 0.511664 * (L[3]! * x! + L[1]! * y! + L[2]! * z!)
  );
}

// The sum eye/light.wesl's `envIrradiance` takes over the terms, one channel.
function shaderIrradiance(
  terms: Float32Array,
  [x, y, z]: readonly number[],
  channel: number,
): number {
  const basis = [1, x!, y!, z!, x! * y!, x! * z!, y! * z!, 3 * z! * z! - 1, x! * x! - y! * y!];
  return basis.reduce((sum, b, term) => sum + terms[term * 4 + channel]! * b, 0);
}

it('regroups the SH irradiance formula term by term, in the order the shader sums them', () => {
  const sh = Array.from({ length: 9 }, (_, i) => [0.3 + i, -0.7 * i, 2 - 0.5 * i] as const);
  const terms = environmentIrradianceTerms(sh, 2);
  for (const n of [
    [0, 0, 1],
    [0.6, 0, 0.8],
    [-0.36, 0.48, -0.8],
    [0, -1, 0],
  ]) {
    for (let channel = 0; channel < 3; channel++) {
      const radiance = sh.map((rgb) => rgb[channel]!);
      expect(shaderIrradiance(terms, n, channel)).toBeCloseTo(2 * readmeIrradiance(radiance, n), 3);
    }
  }
});
