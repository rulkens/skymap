import { describe, expect, it } from 'vitest';
import {
  CHROMATIN_INTERIOR_KEEP,
  CHROMATIN_RIM_UM,
} from '../../../../../src/layers/retinalCells/chromatin/data/chromatinLod.constants';
import { buildRimKeep } from '../../../../../src/layers/retinalCells/chromatin/utils/buildRimKeep';

// A 40-voxel slab of chromatin between two empty faces along x, 0.05 µm a voxel, open in y and z.
const N = 42;
const SIDE = 15;
const mask = {
  originUm: [0, 0, 0] as [number, number, number],
  voxelUm: 0.05,
  dims: [N, SIDE, SIDE] as [number, number, number],
  data: Uint8Array.from({ length: N * SIDE * SIDE }, (_, i) =>
    i % N === 0 || i % N === N - 1 ? 0 : 255,
  ),
};

describe('buildRimKeep', () => {
  const keep = buildRimKeep(mask);
  // Mid y and z, away from the slab's open sides.
  const at = (x: number) => keep[x + N * (7 + SIDE * 7)]! / 255;
  const rimVoxels = CHROMATIN_RIM_UM / mask.voxelUm;

  it('keeps everything against the wall and the interior share past the rim', () => {
    expect(at(1)).toBeGreaterThan(0.95);
    expect(at(N >> 1)).toBeCloseTo(CHROMATIN_INTERIOR_KEEP, 2);
  });

  it('eases in from both walls alike', () => {
    expect(at(rimVoxels + 1)).toBeCloseTo(CHROMATIN_INTERIOR_KEEP, 2);
    expect(at(N - 2 - rimVoxels)).toBeCloseTo(CHROMATIN_INTERIOR_KEEP, 2);
    expect(at(3)).toBeCloseTo(at(N - 4), 5);
    expect(at(2)).toBeGreaterThan(at(4));
  });
});
