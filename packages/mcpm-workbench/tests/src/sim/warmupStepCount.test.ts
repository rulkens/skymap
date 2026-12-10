import { describe, expect, it } from 'vitest';
import { MAX_WARMUP_STEPS } from '../../../src/sim/maxWarmupSteps.constant';
import { warmupStepCount } from '../../../src/sim/warmupStepCount';
import { WARMUP_TOLERANCE } from '../../../src/sim/warmupTolerance.constant';
import { defaultSimSlice } from '../../../src/state/sim/simSlice';

describe('warmupStepCount', () => {
  it('leaves the default persistence under the f16 tolerance, and not one step sooner', () => {
    const p = defaultSimSlice.params.persistence;
    const n = warmupStepCount(p);
    expect(p ** n).toBeLessThanOrEqual(WARMUP_TOLERANCE);
    expect(p ** (n - 1)).toBeGreaterThan(WARMUP_TOLERANCE);
  });
  it('is one step at persistence 0 or below', () => {
    expect(warmupStepCount(0)).toBe(1);
    expect(warmupStepCount(-0.5)).toBe(1);
  });
  it('clamps persistence 1 and slow decays to the cap, and 0.99 still converges', () => {
    expect(warmupStepCount(1)).toBe(MAX_WARMUP_STEPS);
    expect(warmupStepCount(1.5)).toBe(MAX_WARMUP_STEPS);
    expect(warmupStepCount(0.995)).toBe(MAX_WARMUP_STEPS);
    expect(warmupStepCount(0.99)).toBe(759);
  });
  it('never decreases as persistence rises', () => {
    let prev = 0;
    for (let p = 0; p <= 1.0001; p += 0.01) {
      const n = warmupStepCount(p);
      expect(n).toBeGreaterThanOrEqual(prev);
      prev = n;
    }
  });
});
