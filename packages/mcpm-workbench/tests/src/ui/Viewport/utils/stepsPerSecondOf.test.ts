import { describe, expect, it } from 'vitest';
import { stepsPerSecondOf } from '../../../../../src/ui/Viewport/utils/stepsPerSecondOf';

describe('stepsPerSecondOf', () => {
  it('reads the sustained rate across periodic stalls, not the burst rate between them', () => {
    // 8 periods of 500 ms: 30 steps 10 ms apart (a 100 steps/s burst), then a 210 ms stall —
    // the frame loop's redraw. Sustained: 30 steps per 500 ms = 60 steps/s.
    const stepTimesMs = Array.from(
      { length: 8 * 30 },
      (_, i) => Math.floor(i / 30) * 500 + (i % 30) * 10,
    );
    expect(stepsPerSecondOf(stepTimesMs, 2000)).toBeCloseTo(60, 9);
  });

  it('forgets steps older than the window: a slow start does not drag a fast run down', () => {
    const slow = Array.from({ length: 40 }, (_, i) => i * 100); // 10 steps/s for 4 s
    const fast = Array.from({ length: 80 }, (_, i) => 4000 + (i + 1) * 25); // then 40 steps/s for 2 s
    expect(stepsPerSecondOf([...slow, ...fast], 2000)).toBe(40);
  });

  it('averages over the span it has until the series fills the window: 5 steps 250 ms apart is 4 steps/s', () => {
    expect(stepsPerSecondOf([0, 250, 500, 750, 1000], 2000)).toBe(4);
  });

  it('is 0 below two timestamps, so a fresh window never divides by zero', () => {
    expect(stepsPerSecondOf([], 2000)).toBe(0);
    expect(stepsPerSecondOf([123], 2000)).toBe(0);
  });
});
