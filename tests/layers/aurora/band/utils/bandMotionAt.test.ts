import { describe, expect, it } from 'vitest';

import { bandMotionAt } from '../../../../../src/layers/aurora/band/utils/bandMotionAt';

const TILE_KM = 8192;
// 2026-12-04 18:48 UTC as Julian seconds: the size of number the pass really hands in.
const NOW = 2_461_379.283 * 86_400;

describe('bandMotionAt', () => {
  it('depends on the time alone', () => {
    const first = bandMotionAt(NOW, TILE_KM);
    bandMotionAt(NOW + 999, TILE_KM);
    expect(bandMotionAt(NOW, TILE_KM)).toEqual(first);
  });

  it('swings without a jump: a second apart is a small step, everywhere in the cycle', () => {
    for (let second = 0; second < 1500; second += 1) {
      const here = bandMotionAt(NOW + second, TILE_KM);
      const next = bandMotionAt(NOW + second + 1, TILE_KM);
      expect(here.swing).toBeGreaterThanOrEqual(0);
      expect(here.swing).toBeLessThanOrEqual(1);
      expect(Math.abs(next.swing - here.swing)).toBeLessThan(0.01);
    }
  });

  it('moves the large shapes over minutes, not seconds', () => {
    const swings = Array.from(
      { length: 13 },
      (_, minute) => bandMotionAt(NOW + minute * 60, TILE_KM).swing,
    );
    expect(Math.max(...swings) - Math.min(...swings)).toBeGreaterThan(0.8);
    expect(Math.abs(bandMotionAt(NOW + 6, TILE_KM).swing - swings[0]!)).toBeLessThan(0.02);
  });

  it('keeps the drift inside one tile', () => {
    const { driftTiles } = bandMotionAt(NOW, TILE_KM);
    expect(driftTiles).toBeGreaterThanOrEqual(0);
    expect(driftTiles).toBeLessThan(1);
  });
});
