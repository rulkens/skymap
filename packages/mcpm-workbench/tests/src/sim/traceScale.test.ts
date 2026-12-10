import { describe, expect, it } from 'vitest';
import { TRACE_DECAY } from '../../../src/sim/traceDecay.constant';
import { traceScale } from '../../../src/sim/traceScale';

// One voxel in f64, stepped as createMcpmHarness steps it: each step adds with the scale of
// the decays owed before it, then owes one more; a flush divides the scale back out.
function lazyTrace(adds: readonly number[], flushAfter: ReadonlySet<number>, window: number) {
  let stored = 0;
  let owed = 0;
  const flush = (): void => {
    stored /= traceScale(owed);
    owed = 0;
  };
  adds.forEach((add, i) => {
    stored += add * traceScale(owed);
    owed += 1;
    if (owed === window || flushAfter.has(i)) flush();
  });
  flush();
  return stored;
}

describe('traceScale', () => {
  it('leaves the trace per-step decay would, with or without flushes mid-window', () => {
    const adds = Array.from({ length: 53 }, (_, i) => 1 + ((i * 7919) % 13) / 4);
    const perStep = adds.reduce((trace, add) => (trace + add) * TRACE_DECAY, 0);
    for (const window of [1, 4, 64]) {
      expect(lazyTrace(adds, new Set(), window)).toBeCloseTo(perStep, 10);
      expect(lazyTrace(adds, new Set([2, 9, 10, 30]), window)).toBeCloseTo(perStep, 10);
    }
  });
});
