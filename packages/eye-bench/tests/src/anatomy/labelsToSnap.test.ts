/** Eased labels never overlap: a pair passing through each other jumps to its clear targets, and a jump that lands on a third label snaps that one too. */
import { describe, expect, it } from 'vitest';
import { labelsToSnap } from '../../../src/anatomy/utils/labelsToSnap';

const at = (leftPx: number, yPx: number) => ({ leftPx, yPx });

describe('labelsToSnap', () => {
  it('snaps a swapping pair midway and leaves a clear label easing', () => {
    const targets = [at(100, 100), at(100, 160), at(900, 400)];
    const eased = [at(100, 128), at(100, 132), at(880, 400)];
    expect([...labelsToSnap(eased, targets, [120, 120, 120], 22)].sort()).toEqual([0, 1]);
  });

  it('snaps a label a snapped one lands on, until the texts are clear', () => {
    const targets = [at(100, 100), at(100, 200), at(100, 300)];
    // 0 and 1 meet; 0's target lands on 2, still easing near it.
    const eased = [at(100, 190), at(100, 205), at(100, 95)];
    expect([...labelsToSnap(eased, targets, [120, 120, 120], 22)].sort()).toEqual([0, 1, 2]);
  });
});
