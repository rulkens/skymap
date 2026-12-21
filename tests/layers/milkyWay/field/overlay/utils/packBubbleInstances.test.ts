/**
 * Pins the one thing that would silently corrupt the bubble-view overlay:
 * relics and cavities in the columns contiguously in that order, with kind 0
 * then kind 1 — bubblePresent.wesl reads `kind` as a flat lane, so a swapped
 * order repaints cavities as relics with no error.
 */
import { describe, expect, it } from 'vitest';
import { packBubbleInstances } from '../../../../../../src/layers/milkyWay/field/overlay/utils/packBubbleInstances';
import type { DustBubblePlacement } from '../../../../../../src/layers/milkyWay/field/dust/@types/DustBubblePlacement';

describe('packBubbleInstances', () => {
  it('puts relics then cavities contiguously in the columns, with kind 0 then 1', () => {
    const relics: readonly DustBubblePlacement[] = [
      { center: [1, 2, 3], radius: 4 },
      { center: [5, 6, 7], radius: 8 },
    ];
    const cavities: readonly DustBubblePlacement[] = [{ center: [9, 10, 11], radius: 12 }];

    const { count, centerAndRadius, kind } = packBubbleInstances(relics, cavities);

    expect(count).toBe(3);
    // Cavity 0 is row 2, after BOTH relics.
    expect(Array.from(centerAndRadius)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(Array.from(kind)).toEqual([0, 0, 1]);
  });
});
