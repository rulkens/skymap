import { describe, expect, it } from 'vitest';

import { FIELD_CACHE_SPAN_ENDS } from '../../../../../../src/layers/milkyWay/field/cache/data/fieldCacheSpanEnds';
import { fieldSpanRange } from '../../../../../../src/layers/milkyWay/field/cache/utils/fieldSpanRange';

describe('fieldSpanRange', () => {
  // Counts no span count divides, down to fewer instances than spans.
  it.each([1814, 6500, 372, 5, 1, 0])('tiles %i instances with no gap and no overlap', (count) => {
    for (const ends of Object.values(FIELD_CACHE_SPAN_ENDS)) {
      let next = 598;
      ends.forEach((to, i) => {
        const range = fieldSpanRange({ first: 598, count }, { from: ends[i - 1] ?? 0, to });
        expect(range.first).toBe(next);
        expect(range.count).toBeGreaterThanOrEqual(0);
        next += range.count;
      });
      expect(next).toBe(598 + count);
    }
  });
});
