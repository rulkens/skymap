import { describe, expect, it } from 'vitest';
import { padSlabInto } from '../../../../tools/volumes/utils/padSlabInto';

describe('padSlabInto', () => {
  it('lands a voxel at the shifted X-slowest index and leaves the margin zero', () => {
    const src = new Float32Array(2 * 3 * 4);
    src[(1 * 3 + 2) * 4 + 3] = 9; // (x, y, z) = (1, 2, 3)
    const dst = new Float32Array(4 * 5 * 7);
    padSlabInto(dst, [4, 5, 7], src, [2, 3, 4], [1, 2, 0], 0);
    expect(dst[(2 * 5 + 4) * 7 + 3]).toBe(9); // (2, 4, 3)
    expect(dst.reduce((a, b) => a + b, 0)).toBe(9);
  });

  it('places a slab of later rows at x0 plus the low pad', () => {
    const dst = new Float32Array(4);
    padSlabInto(dst, [4, 1, 1], Float32Array.of(5), [2, 1, 1], [1, 0, 0], 1);
    expect([...dst]).toEqual([0, 0, 5, 0]);
  });
});
