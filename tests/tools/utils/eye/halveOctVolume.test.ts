import { expect, it } from 'vitest';

import { halveOctVolume } from '../../../../tools/utils/eye/halveOctVolume';

it('averages each 2x2x2 box, keeping x, y and z apart', () => {
  const [w, h, d] = [4, 4, 2];
  const values = Float32Array.from({ length: w * h * d }, (_, i) => {
    const [x, y, z] = [i % w, Math.floor(i / w) % h, Math.floor(i / (w * h))];
    return x + 10 * y + 100 * z;
  });
  const half = halveOctVolume(values, [w, h, d]);
  expect(half.dims).toEqual([2, 2, 1]);
  expect(Array.from(half.values)).toEqual([55.5, 57.5, 75.5, 77.5]);
});
