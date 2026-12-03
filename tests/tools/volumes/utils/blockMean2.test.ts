import { describe, expect, it } from 'vitest';
import { blockMean2 } from '../../../../tools/volumes/utils/blockMean2';

describe('blockMean2', () => {
  it('averages each 2x2x2 block on an asymmetric grid (catches an axis swap)', () => {
    // dims 2 x 2 x 4, value = 100x + 10y + z, so the two z-blocks differ.
    const src = new Float32Array(16);
    for (let x = 0; x < 2; x++)
      for (let y = 0; y < 2; y++)
        for (let z = 0; z < 4; z++) src[(x * 2 + y) * 4 + z] = 100 * x + 10 * y + z;
    const out = blockMean2(src, [2, 2, 4]);
    expect(out.dims).toEqual([1, 1, 2]);
    expect([...out.data]).toEqual([55.5, 57.5]);
  });

  it('refuses an odd dimension', () => {
    expect(() => blockMean2(new Float32Array(3), [1, 3, 1])).toThrow(/even/);
  });
});
