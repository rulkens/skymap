import { describe, expect, it } from 'vitest';

import type { FieldView } from '../../../../../../src/layers/milkyWay/field/@types/FieldView';
import { fieldCacheSteps } from '../../../../../../src/layers/milkyWay/field/cache/utils/fieldCacheSteps';

const lookingAlong = (fwd: FieldView['fwd']): FieldView => ({
  eye: [0, 0, 0],
  right: [1, 0, 0],
  up: [0, 1, 0],
  fwd,
  frustum: { tanLeft: -1, tanRight: 1, tanDown: -1, tanUp: 1 },
});

describe('fieldCacheSteps', () => {
  // The scratch transmit holds one face's dust: a face's tiers must be consecutive, dust first.
  it('is face-major, dust first, starting at the face the view looks at', () => {
    const steps = fieldCacheSteps(
      ['dustMap', 'field', 'shells', 'young', 'dig'],
      [lookingAlong([0.1, 0.2, -0.97])],
    );
    expect(steps).toHaveLength(18);
    expect(steps.slice(0, 3)).toEqual([
      { face: 5, tier: 'dustMap' },
      { face: 5, tier: 'field' },
      { face: 5, tier: 'dig' },
    ]);
    for (let i = 0; i < steps.length; i += 3) {
      expect(steps.slice(i, i + 3).map((step) => step.tier)).toEqual(['dustMap', 'field', 'dig']);
      expect(new Set(steps.slice(i, i + 3).map((step) => step.face)).size).toBe(1);
    }
    expect(steps[17]!.face).toBe(4);
  });

  it('skips a cached tier the frame does not encode', () => {
    const steps = fieldCacheSteps(['dustMap', 'field'], [lookingAlong([1, 0, 0])]);
    expect(steps).toHaveLength(12);
    expect(steps.some((step) => step.tier === 'dig')).toBe(false);
  });
});
