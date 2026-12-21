/**
 * estimateBoxGpuBytes — the live GPU memory figure: three grids, six agent lanes and the
 * sort's two row lanes of points + agents, the sort's bucket table, and the densities
 * buffer, one entry per catalog point.
 */
import { describe, expect, it } from 'vitest';
import { estimateBoxGpuBytes } from '../../../../src/sim/memory/estimateBoxGpuBytes';
import { defaultGridSlice } from '../../../../src/state/grid/gridSlice';

describe('estimateBoxGpuBytes', () => {
  it('counts densities per catalog point, not per lane', () => {
    // The default box is 272³ voxels: 20_123_648 × 4 bytes per grid; lanes 4 bytes per entry.
    const grids = 3 * 20_123_648 * 4;
    // 32x4x4 sort bricks over 272³: 9 × 68 × 68 = 41_616 buckets of 4 bytes.
    const buckets = 41_616 * 4;
    expect(estimateBoxGpuBytes(defaultGridSlice, 2_000_000, 0)).toBe(
      grids + 8 * 4 * 2_000_000 + buckets,
    );
    expect(estimateBoxGpuBytes(defaultGridSlice, 2_000_000, 1_000_000)).toBe(
      grids + 8 * 4 * 3_000_000 + 4 * 1_000_000 + buckets,
    );
  });
});
