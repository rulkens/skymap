import { describe, expect, it } from 'vitest';
import { frozenTraceStep } from '../../../src/sim/frozenTraceStep';

// One voxel in f64 under the shaders' contract (traceDecay.wesl): an add at window step w is
// divided by d^w, a closing step scales by d^(w + 1), a flush by d^(decays owed).
function lazyTrace(
  adds: readonly number[],
  flushAfter: ReadonlySet<number>,
  d: number,
  window: number,
) {
  let trace = 0;
  let owed = 0;
  adds.forEach((add, i) => {
    const step = frozenTraceStep(owed, window);
    trace += add / d ** step.traceWindowStep;
    if (step.decays) trace *= d ** (step.traceWindowStep + 1);
    owed = step.deferredDecays;
    if (flushAfter.has(i)) {
      trace *= d ** owed;
      owed = 0;
    }
  });
  return trace * d ** owed;
}

describe('frozenTraceStep', () => {
  it('decays on every window-th step and owes nothing after it', () => {
    let owed = 0;
    const closing: number[] = [];
    for (let i = 0; i < 48; i++) {
      const step = frozenTraceStep(owed, 16);
      expect(step.traceWindowStep).toBe(i % 16);
      if (step.decays) closing.push(i);
      owed = step.deferredDecays;
    }
    expect(closing).toEqual([15, 31, 47]);
    expect(owed).toBe(0);
  });

  it('leaves the trace per-step decay would, with or without flushes mid-window', () => {
    const d = 0.9873;
    const adds = Array.from({ length: 53 }, (_, i) => 1 + ((i * 7919) % 13) / 4);
    const perStep = adds.reduce((trace, add) => (trace + add) * d, 0);
    for (const window of [1, 4, 16]) {
      expect(lazyTrace(adds, new Set(), d, window)).toBeCloseTo(perStep, 10);
      expect(lazyTrace(adds, new Set([2, 9, 10, 30]), d, window)).toBeCloseTo(perStep, 10);
    }
  });
});
