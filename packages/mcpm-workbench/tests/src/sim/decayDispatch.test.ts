import { describe, expect, it } from 'vitest';

import { decayDispatch } from '../../../src/sim/decayDispatch';

describe('decayDispatch', () => {
  it('covers a partial tile at the high face', () => {
    // 712 / 16 = 44.5 → 45 and 728 / 64 = 11.4 → 12: a floor would leave the far voxels undecayed.
    expect(decayDispatch([712, 1200, 728])).toEqual([45, 300, 12]);
  });
});
