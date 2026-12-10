/**
 * estimateBoxGpuBytes — the live GPU memory figure: three grids plus six agent
 * lanes of points + agents, and the densities buffer, one entry per catalog point.
 */
import { describe, expect, it } from 'vitest';
import { estimateBoxGpuBytes } from '../../../../src/sim/memory/estimateBoxGpuBytes';
import { defaultGridSlice } from '../../../../src/state/grid/gridSlice';

describe('estimateBoxGpuBytes', () => {
  it('counts densities per catalog point, not per lane', () => {
    // The default box is 272³ voxels: 20_123_648 × 4 bytes per grid; lanes 4 bytes per entry.
    const grids = 3 * 20_123_648 * 4;
    expect(estimateBoxGpuBytes(defaultGridSlice, 2_000_000, 0)).toBe(grids + 6 * 4 * 2_000_000);
    expect(estimateBoxGpuBytes(defaultGridSlice, 2_000_000, 1_000_000)).toBe(
      grids + 6 * 4 * 3_000_000 + 4 * 1_000_000,
    );
  });
});
