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
  cutFacePx: null,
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

/** Whether the segment a–b meets the rectangle (Liang–Barsky clip). */
const segmentHitsRect = (
  a: readonly [number, number],
  b: readonly [number, number],
  [left, top, right, bottom]: readonly [number, number, number, number],
): boolean => {
  let enter = 0;
  let leave = 1;
  const d = [b[0] - a[0], b[1] - a[1]];
  for (const [p, q] of [
    [-d[0]!, a[0] - left],
    [d[0]!, right - a[0]],
    [-d[1]!, a[1] - top],
    [d[1]!, bottom - a[1]],
  ] as const) {
    if (p === 0) {
      if (q < 0) return false;
    } else if (p < 0) enter = Math.max(enter, q / p);
    else leave = Math.min(leave, q / p);
  }
  return enter < leave;
};

/** Every leader, from a pixel off its text's inner edge to its anchor, misses every text box. */
const expectLeadersClear = (inputs: readonly LayoutInput[]): void => {
  const placed = layoutLabels(inputs, FRAME);
  const half = FRAME.lineHeightPx / 2;
  const boxes = placed.map((slot) => {
    const width = inputs.find((each) => each.id === slot.id)!.widthPx;
    return [slot.leftPx, slot.yPx - half, slot.leftPx + width, slot.yPx + half] as const;
  });
  placed.forEach((slot, i) => {
    const start: [number, number] = [
      slot.side === 'left' ? boxes[i]![2] + 1 : boxes[i]![0] - 1,
      slot.yPx,
    ];
    const anchor = inputs.find((each) => each.id === slot.id)!.anchorPx;
    for (const box of boxes) expect(segmentHitsRect(start, anchor, box), slot.id).toBe(false);
  });
};

describe('layoutLabels leaders', () => {
  it('keeps a leader off the text when its anchor lies past the column (a muscle out to the side)', () => {
    expectLeadersClear([
      input('belly', 1300, 300),
      input('farBelly', 1420, 330),
      input('front', 900, 400),
      input('iris', 1000, 500),
      input('pupil', 700, 450),
      input('leftBelly', 200, 420),
      input('leftTendon', 380, 600),
    ]);
  });

  it('keeps every leader off every text, wherever a label fits beside its anchor', () => {
    let seed = 7;
    const next = (): number => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    for (let round = 0; round < 40; round++) {
      expectLeadersClear(
        Array.from({ length: 12 }, (_, i) =>
          input(`p${i}`, 176 + next() * 1248, 40 + next() * 820),
        ),
      );
    }
  });

  it('moves a label off a side its text no longer fits on once, not back and forth', () => {
    let side: 'left' | 'right' | null = 'right';
    const sides: string[] = [];
    for (const x of [1420, 1424, 1426, 1430, 1426, 1423, 1420, 1426]) {
      side = layoutLabels([input('a', x, 450, side)], FRAME)[0]!.side;
      sides.push(side);
    }
    expect(sides.filter((each, i) => i > 0 && each !== sides[i - 1])).toHaveLength(1);
  });
});

describe('layoutLabels with a cut', () => {
  it('sends a label to the side whose leader does not cross the cut face', () => {
    const face: [number, number][] = [
      [820, 300],
      [1100, 300],
      [1100, 600],
      [820, 600],
    ];
    const slot = layoutLabels([input('a', 820, 450)], { ...FRAME, cutFacePx: face })[0]!;
    expect(slot.side).toBe('left');
    expect(layoutLabels([input('a', 820, 450)], FRAME)[0]!.side).toBe('right');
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
