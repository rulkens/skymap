import { describe, expect, it } from 'vitest';
import { propagateRunCount } from '../../../src/sim/propagateRunCount';

describe('propagateRunCount', () => {
  it('keeps whole 100,000-row slices', () => {
    expect(propagateRunCount(10_324_901)).toBe(10_300_000);
    expect(propagateRunCount(200_000)).toBe(200_000);
  });
});
