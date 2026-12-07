import { describe, expect, it } from 'vitest';

import type { FieldCacheKey } from '../../../../../../src/layers/milkyWay/field/cache/@types/FieldCacheKey';
import { fieldCacheAnchorEye } from '../../../../../../src/layers/milkyWay/field/cache/utils/fieldCacheAnchorEye';

const keyAt = (x: number): FieldCacheKey => ({
  eye: [x, 0, 0],
  faceSizes: { dustMap: 1, field: 1, dig: 1 },
  contentRevision: 0,
  headers: new Float32Array(0),
});

describe('fieldCacheAnchorEye', () => {
  it('snaps to the held eye inside the tolerance and passes a farther eye through', () => {
    const state = { key: keyAt(0), built: 0, candidate: keyAt(10), stillFrames: 0 };
    expect(fieldCacheAnchorEye(state, [0.5, 0, 0], 1)).toBe(state.key.eye);
    expect(fieldCacheAnchorEye(state, [10.5, 0, 0], 1)).toBe(state.candidate.eye);
    const far = [5, 0, 0] as const;
    expect(fieldCacheAnchorEye(state, far, 1)).toBe(far);
  });
});
