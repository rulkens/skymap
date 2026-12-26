import { describe, expect, it } from 'vitest';
import { writeHiLoColumns } from '../../../src/utils/math/writeHiLoColumns';

describe('writeHiLoColumns', () => {
  it('splits a row so hi + lo recovers the f64 value where a plain f32 cannot', () => {
    const v = [1.2345678901234567, -3.1415926535897932, 160 * 4.848e-12];
    const hi = new Float32Array(6);
    const lo = new Float32Array(6);
    writeHiLoColumns(v, 0, hi, lo, 1);
    for (let k = 0; k < 3; k++) {
      expect(hi[3 + k]! + lo[3 + k]!).toBeCloseTo(v[k]!, 12);
      expect(hi[3 + k]).toBe(Math.fround(v[k]!));
    }
    expect(hi[0]).toBe(0);
  });
});
