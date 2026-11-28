/** The label layout's promises: columns outside the eye, no overlap, inside the frame, no flip on a small swing. */
import { describe, expect, it } from 'vitest';
import type { LayoutFrame } from '../../../@types/anatomy/LayoutFrame';
import type { LayoutInput } from '../../../@types/anatomy/LayoutInput';
import { LABEL_LINE_GAP } from '../../../src/anatomy/data/anatomy.constants';
import { layoutLabels } from '../../../src/anatomy/utils/layoutLabels';
import { vesselDirectionFromPixels } from '../../../src/anatomy/utils/vesselDirectionFromPixels';

const FRAME: LayoutFrame = {
  sizePx: [1600, 900],
  centrePx: [800, 450],
  splitXPx: 800,
  silhouetteRadiusPx: 250,
  lineHeightPx: 22,
  padPx: 28,
  avoidPx: null,
};
const input = (
  id: string,
  x: number,
  y: number,
  side: 'left' | 'right' | null = null,
): LayoutInput => ({
  id,
  anchorPx: [x, y],
  widthPx: 120,
  previousSide: side,
});

describe('layoutLabels', () => {
  const anchors = Array.from({ length: 10 }, (_, i) =>
    input(`p${i}`, 700 + (i % 3) * 60, 420 + i * 4),
  );
  const placed = layoutLabels(anchors, FRAME);

  it('places every label, outside the silhouette and inside the frame', () => {
    expect(placed).toHaveLength(10);
    for (const slot of placed) {
      const right = slot.leftPx + 120;
      if (slot.side === 'left') expect(right).toBeLessThanOrEqual(800 - 250 - 28 + 1e-6);
      else expect(slot.leftPx).toBeGreaterThanOrEqual(800 + 250 + 28 - 1e-6);
      expect(slot.leftPx).toBeGreaterThanOrEqual(28);
      expect(right).toBeLessThanOrEqual(1600 - 28);
      expect(slot.yPx).toBeGreaterThanOrEqual(28 + 11 - 1e-6);
      expect(slot.yPx).toBeLessThanOrEqual(900 - 28 - 11 + 1e-6);
    }
  });

  it('keeps labels of one column a line apart', () => {
    for (const side of ['left', 'right']) {
      const ys = placed
        .filter((s) => s.side === side)
        .map((s) => s.yPx)
        .sort((a, b) => a - b);
      for (let i = 1; i < ys.length; i++) {
        expect(ys[i]! - ys[i - 1]!).toBeGreaterThanOrEqual(22 * LABEL_LINE_GAP - 1e-6);
      }
    }
  });

  it('keeps a label on its side across a small swing of its anchor over the centre', () => {
    const slot = layoutLabels([input('a', 810, 450, 'left')], FRAME)[0]!;
    expect(slot.side).toBe('left');
    expect(layoutLabels([input('a', 810, 450, null)], FRAME)[0]!.side).toBe('right');
    expect(layoutLabels([input('a', 1000, 450, 'left')], FRAME)[0]!.side).toBe('right');
  });
});

describe('layoutLabels with a panel', () => {
  it('keeps a label whose text reaches under the panel below it, and leaves others where they are', () => {
    const panel = { left: 20, top: 20, right: 400, bottom: 600 };
    const frame = { ...FRAME, avoidPx: panel };
    const slot = layoutLabels([input('a', 700, 100, 'left')], frame)[0]!;
    expect(slot.yPx).toBeGreaterThanOrEqual(panel.bottom + 28 + 11 - 1e-6);
    const clear = layoutLabels([input('b', 700, 100, 'left')], {
      ...frame,
      avoidPx: { ...panel, right: 100 },
    })[0]!;
    expect(clear.yPx).toBeCloseTo(100);
  });
});

describe('vesselDirectionFromPixels', () => {
  it('finds the highest alpha in its window and none where alpha is zero', () => {
    const size = 64;
    const blank = new Uint8ClampedArray(size * size * 4).map((_, i) => (i % 4 === 3 ? 0 : 220));
    expect(vesselDirectionFromPixels(blank, size)).toBeNull();
    // Polar 50 degrees at azimuth 20 degrees: radius 50/360 of the width, from the centre.
    const radius = (50 / 360) * size;
    const x = Math.round(size / 2 + radius * Math.cos((20 * Math.PI) / 180));
    const y = Math.round(size / 2 + radius * Math.sin((20 * Math.PI) / 180));
    const at = (y * size + x) * 4;
    const vessel = new Uint8ClampedArray(blank);
    vessel[at + 3] = 200;
    const direction = vesselDirectionFromPixels(vessel, size)!;
    expect(Math.acos(direction[2]) * (180 / Math.PI)).toBeCloseTo(50, -1);
  });
});
