import { describe, expect, it } from 'vitest';

import { curtainLoopAt } from '../../../../../src/layers/aurora/curtains/utils/curtainLoopAt';

const STRIP_KM = 128;
// 2026-12-04 18:48 UTC as Julian seconds: the size of number the pass really hands in.
const NOW = 2_461_379.283 * 86_400;

describe('curtainLoopAt', () => {
  it('gives the same loop for the same time, whatever was asked before', () => {
    const first = curtainLoopAt(NOW, STRIP_KM);
    curtainLoopAt(NOW + 1234.5, STRIP_KM);
    expect(curtainLoopAt(NOW, STRIP_KM)).toEqual(first);
  });

  it('moves on within a loop and comes back after one', () => {
    const start = curtainLoopAt(NOW, STRIP_KM);
    const later = curtainLoopAt(NOW + 6, STRIP_KM);
    expect(Math.abs(later.firstPhase - start.firstPhase)).toBeGreaterThan(0.1);
    const lap = curtainLoopAt(NOW + 48, STRIP_KM);
    expect(lap.firstPhase).toBeCloseTo(start.firstPhase, 4);
    expect(lap.secondWeight).toBeCloseTo(start.secondWeight, 4);
  });

  it('hides each flipbook read while its phase wraps, so the loop has no visible seam', () => {
    for (let second = 0; second < 96; second += 0.25) {
      const loop = curtainLoopAt(NOW + second, STRIP_KM);
      const firstWeight = 1 - loop.secondWeight;
      // A read's distance from its own wrap, 0 at the wrap and 0.5 at the middle of its run.
      const fromWrap = (phase: number): number => Math.min(phase, 1 - phase);
      expect(firstWeight).toBeLessThanOrEqual(2 * fromWrap(loop.firstPhase) + 1e-6);
      expect(loop.secondWeight).toBeLessThanOrEqual(2 * fromWrap(loop.secondPhase) + 1e-6);
    }
  });

  it('keeps the drift inside one strip length', () => {
    const { driftStrips } = curtainLoopAt(NOW, STRIP_KM);
    expect(driftStrips).toBeGreaterThanOrEqual(0);
    expect(driftStrips).toBeLessThan(1);
  });
});
