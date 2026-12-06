import { describe, expect, it } from 'vitest';

import { samplesUnion } from '../../../src/utils/render/samplesUnion';

describe('samplesUnion', () => {
  it('keeps first-seen order and drops repeats', () => {
    expect(samplesUnion(['a', 'b'], ['b', 'c', 'a'])).toEqual(['a', 'b', 'c']);
  });

  it('is undefined when neither side samples anything', () => {
    expect(samplesUnion(undefined, undefined)).toBeUndefined();
    expect(samplesUnion([], undefined)).toBeUndefined();
  });
});
