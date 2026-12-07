import { describe, expect, it } from 'vitest';

import type { FieldView } from '../../../../../../src/layers/milkyWay/field/@types/FieldView';
import { FIELD_CACHE_SPAN_ENDS } from '../../../../../../src/layers/milkyWay/field/cache/data/fieldCacheSpanEnds';
import { FIELD_CACHE_TIERS } from '../../../../../../src/layers/milkyWay/field/cache/data/fieldCacheTiers';
import { fieldCacheSteps } from '../../../../../../src/layers/milkyWay/field/cache/utils/fieldCacheSteps';

const ENDS = { dustMap: [0.5, 1], field: [0.25, 0.5, 1], dig: [1] };
const PER_FACE = ['dustMap', 'dustMap', 'field', 'field', 'field', 'dig'];

const lookingAlong = (fwd: FieldView['fwd']): FieldView => ({
  eye: [0, 0, 0],
  right: [1, 0, 0],
  up: [0, 1, 0],
  fwd,
  frustum: { tanLeft: -1, tanRight: 1, tanDown: -1, tanUp: 1 },
});

describe('fieldCacheSteps', () => {
  // The scratch transmit holds one face's dust: all of a face's dust spans come before its field's.
  it('is face-major, dust first, starting at the face the view looks at', () => {
    const steps = fieldCacheSteps(
      ['dustMap', 'field', 'shells', 'young', 'dig'],
      [lookingAlong([0.1, 0.2, -0.97])],
      ENDS,
    );
    expect(steps).toHaveLength(36);
    expect(steps[0]!.face).toBe(5);
    for (let i = 0; i < steps.length; i += 6) {
      const face = steps.slice(i, i + 6);
      expect(face.map((step) => step.tier)).toEqual(PER_FACE);
      expect(new Set(face.map((step) => step.face)).size).toBe(1);
    }
    expect(steps[35]!.face).toBe(4);
  });

  // The span at 0 clears and the one at 1 runs the transmit; a gap or an overlap is lost or doubled light.
  it("covers a face-tier's instance list once, in list order", () => {
    const field = fieldCacheSteps(['field'], [lookingAlong([1, 0, 0])], ENDS).slice(0, 3);
    expect(field.map((step) => step.span)).toEqual([
      { from: 0, to: 0.25 },
      { from: 0.25, to: 0.5 },
      { from: 0.5, to: 1 },
    ]);
  });

  it('skips a cached tier the frame does not encode', () => {
    const steps = fieldCacheSteps(['dustMap', 'field'], [lookingAlong([1, 0, 0])], ENDS);
    expect(steps).toHaveLength(30);
    expect(steps.some((step) => step.tier === 'dig')).toBe(false);
  });
});

describe('FIELD_CACHE_SPAN_ENDS', () => {
  it.each(FIELD_CACHE_TIERS)('%s ascends to exactly 1', (tier) => {
    const ends = FIELD_CACHE_SPAN_ENDS[tier];
    expect(ends[ends.length - 1]).toBe(1);
    expect(ends.every((end, i) => end > (ends[i - 1] ?? 0))).toBe(true);
  });
});
