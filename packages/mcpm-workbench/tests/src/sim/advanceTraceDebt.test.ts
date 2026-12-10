import { describe, expect, it } from 'vitest';
import { advanceTraceDebt } from '../../../src/sim/advanceTraceDebt';
import { TRACE_DECAY } from '../../../src/sim/traceDecay.constant';
import { traceScale } from '../../../src/sim/traceScale';

// One voxel in f64, stepped through advanceTraceDebt as createMcpmHarness's step() applies
// it; a flush (flushTrace) divides the scale of the decays owed back out.
function lazyTrace(adds: readonly number[], flushAfter: ReadonlySet<number>, maxOwed: number) {
  let stored = 0;
  let owed = 0;
  const flush = (): void => {
    stored /= traceScale(owed);
    owed = 0;
  };
  adds.forEach((add, i) => {
    const debt = advanceTraceDebt(owed, maxOwed);
    stored += add * debt.addScale;
    owed = debt.owedAfter;
    if (debt.flushes || flushAfter.has(i)) flush();
  });
  flush();
  return stored;
}

describe('advanceTraceDebt', () => {
  it('leaves the trace per-step decay would, with or without flushes between caps', () => {
    const adds = Array.from({ length: 53 }, (_, i) => 1 + ((i * 7919) % 13) / 4);
    const perStep = adds.reduce((trace, add) => (trace + add) * TRACE_DECAY, 0);
    for (const maxOwed of [1, 4, 64]) {
      expect(lazyTrace(adds, new Set(), maxOwed)).toBeCloseTo(perStep, 10);
      expect(lazyTrace(adds, new Set([2, 9, 10, 30]), maxOwed)).toBeCloseTo(perStep, 10);
    }
  });

  it('flushes on the step that brings the owed decays to the cap, never past it', () => {
    let owed = 0;
    const flushing: number[] = [];
    for (let i = 0; i < 12; i++) {
      const debt = advanceTraceDebt(owed, 4);
      expect(debt.owedAfter).toBeLessThanOrEqual(4);
      if (debt.flushes) flushing.push(i);
      owed = debt.flushes ? 0 : debt.owedAfter;
    }
    expect(flushing).toEqual([3, 7, 11]);
  });
});
