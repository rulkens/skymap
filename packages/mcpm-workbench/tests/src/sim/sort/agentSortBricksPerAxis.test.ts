import { describe, expect, it } from 'vitest';

import { agentSortBricksPerAxis } from '../../../../src/sim/sort/agentSortBricksPerAxis';

describe('agentSortBricksPerAxis', () => {
  it('rounds partial bricks up', () => {
    // 712 / 32 = 22.25 → 23 bricks; 1200 and 728 divide by 4 exactly.
    expect(agentSortBricksPerAxis([712, 1200, 728])).toEqual([23, 300, 182]);
  });
});
