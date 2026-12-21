import { describe, expect, it } from 'vitest';

import { longestFrameGap } from '../../../tools/phone/longestFrameGap';

describe('longestFrameGap', () => {
  it('finds the widest gap between frames given out of order', () => {
    expect(longestFrameGap([5000, 100, 600, 1100])).toEqual({ startMs: 1100, lengthMs: 3900 });
  });

  it('is undefined below two frames', () => {
    expect(longestFrameGap([])).toBeUndefined();
    expect(longestFrameGap([100])).toBeUndefined();
  });
});
