import { describe, expect, it } from 'vitest';
import { decideType } from '../../../../../../tools/galaxy-renderer/src/matcher/discFinder/decideType';

describe('decideType', () => {
  it('leaves a close elliptical against lenticular call open', () => {
    expect(decideType([0.5, 0.4, 0.05, 0.05]).type).toBe('unsure');
    expect(decideType([0.8, 0.1, 0.05, 0.05]).type).toBe('elliptical');
    expect(decideType([0.1, 0.1, 0.7, 0.1]).type).toBe('spiral');
  });
});
