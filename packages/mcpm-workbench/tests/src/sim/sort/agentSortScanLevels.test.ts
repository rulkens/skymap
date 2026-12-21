/**
 * agentSortScanLevels — the scan's level layout at each block-size boundary, hand-computed
 * for 256-entry blocks. An off-by-one here drops a level (a block's total is never added
 * back) or overlaps two levels' totals in blockSums.
 */
import { describe, expect, it } from 'vitest';

import { agentSortScanLevels } from '../../../../src/sim/sort/agentSortScanLevels';

describe('agentSortScanLevels', () => {
  it('scans one full block in one level', () => {
    expect(agentSortScanLevels(256)).toEqual({
      levels: [{ dataOffset: 0, count: 256, sumsOffset: 0 }],
      blockSumsLength: 1,
    });
  });

  it('adds a level for one bucket past a block', () => {
    expect(agentSortScanLevels(257)).toEqual({
      levels: [
        { dataOffset: 0, count: 257, sumsOffset: 0 },
        { dataOffset: 0, count: 2, sumsOffset: 2 },
      ],
      blockSumsLength: 3,
    });
  });

  it('needs two levels for 256 full blocks', () => {
    expect(agentSortScanLevels(65_536)).toEqual({
      levels: [
        { dataOffset: 0, count: 65_536, sumsOffset: 0 },
        { dataOffset: 0, count: 256, sumsOffset: 256 },
      ],
      blockSumsLength: 257,
    });
  });

  it('needs three levels for one bucket more', () => {
    expect(agentSortScanLevels(65_537)).toEqual({
      levels: [
        { dataOffset: 0, count: 65_537, sumsOffset: 0 },
        { dataOffset: 0, count: 257, sumsOffset: 257 },
        { dataOffset: 257, count: 2, sumsOffset: 259 },
      ],
      blockSumsLength: 260,
    });
  });
});
