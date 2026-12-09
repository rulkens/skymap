import { describe, expect, it } from 'vitest';
import { stepsPerSecondOf } from '../../../../../src/ui/Viewport/utils/stepsPerSecondOf';

describe('stepsPerSecondOf', () => {
  it('counts intervals, not timestamps: 5 steps 250 ms apart is 4 steps/s', () => {
    expect(stepsPerSecondOf([0, 250, 500, 750, 1000])).toBe(4);
  });

  it('is 0 below two timestamps, so a fresh window never divides by zero', () => {
    expect(stepsPerSecondOf([])).toBe(0);
    expect(stepsPerSecondOf([123])).toBe(0);
  });
});
