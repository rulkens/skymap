/** The label layout's promises: the shortest leader that crosses no text, texts clear of the eye and inside the frame, no flip on a small swing. */
import { describe, expect, it } from 'vitest';
import type { LabelSide } from '../../../@types/anatomy/LabelSide';
import type { LayoutFrame } from '../../../@types/anatomy/LayoutFrame';
import type { LayoutInput } from '../../../@types/anatomy/LayoutInput';
import type { LayoutResult } from '../../../@types/anatomy/LayoutResult';
import { LABEL_LINE_GAP } from '../../../src/anatomy/data/anatomy.constants';
import { layoutLabels } from '../../../src/anatomy/utils/layoutLabels';
import { leaderStartPx } from '../../../src/anatomy/utils/leaderStartPx';
import { vesselDirectionFromPixels } from '../../../src/anatomy/utils/vesselDirectionFromPixels';

const FRAME: LayoutFrame = {
  boundsPx: { x0: 0, y0: 0, x1: 1600, y1: 900 },
  centrePx: [800, 450],
  silhouetteRadiusPx: 250,
  lineHeightPx: 22,
  padPx: 28,
  leaderGapPx: 8,
  cutFacePx: null,
};
const input = (
  id: string,
  x: number,
  y: number,
  side: LabelSide | null = null,
  widthPx = 120,
): LayoutInput => ({
  id,
  anchors: [{ index: 0, px: [x, y], facing: 1 }],
  widthPx,
  previous: side === null ? null : { side, anchorIndex: 0 },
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

/** Every text and leader inside the frame's bounds, and every leader, from its start to its anchor,
 * misses every text. */
const expectLayoutClear = (inputs: readonly LayoutInput[], frame = FRAME): void => {
  const { x0, y0, x1, y1 } = frame.boundsPx;
  const placed = layoutLabels(inputs, frame);
  const half = frame.lineHeightPx / 2;
  const inputOf = (id: string): LayoutInput => inputs.find((each) => each.id === id)!;
  const boxes = placed.map(
    (slot) =>
      [
        slot.leftPx,
        slot.yPx - half,
        slot.leftPx + inputOf(slot.id).widthPx,
        slot.yPx + half,
      ] as const,
  );
  for (const [left, top, right, bottom] of boxes) {
    expect(left).toBeGreaterThanOrEqual(x0);
    expect(top).toBeGreaterThanOrEqual(y0);
    expect(right).toBeLessThanOrEqual(x1);
    expect(bottom).toBeLessThanOrEqual(y1);
  }
  placed.forEach((slot) => {
    const start = leaderStartPx(slot, inputOf(slot.id).widthPx, slot.anchorPx, frame);
    expect(start[0]).toBeGreaterThanOrEqual(x0);
    expect(start[0]).toBeLessThanOrEqual(x1);
    for (const box of boxes)
      expect(segmentHitsRect(start, slot.anchorPx, box), slot.id).toBe(false);
  });
};

describe('layoutLabels', () => {
  const anchors = Array.from({ length: 10 }, (_, i) =>
    input(`p${i}`, 700 + (i % 3) * 60, 420 + i * 4),
  );
  const placed = layoutLabels(anchors, FRAME);

  it('places every label clear of the silhouette and inside the frame', () => {
    expect(placed).toHaveLength(10);
    for (const slot of placed) {
      const [left, top, right, bottom] = [
        slot.leftPx,
        slot.yPx - 11,
        slot.leftPx + 120,
        slot.yPx + 11,
      ];
      const nearX = Math.min(Math.max(800, left), right);
      const nearY = Math.min(Math.max(450, top), bottom);
      expect(Math.hypot(nearX - 800, nearY - 450)).toBeGreaterThanOrEqual(250 - 1e-6);
    }
    expectLayoutClear(anchors);
  });

  it('keeps labels of one side a line apart', () => {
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
    expect(layoutLabels([input('a', 810, 450, 'left')], FRAME)[0]!.side).toBe('left');
    expect(layoutLabels([input('a', 810, 450, null)], FRAME)[0]!.side).toBe('right');
    expect(layoutLabels([input('a', 1000, 450, 'left')], FRAME)[0]!.side).toBe('right');
  });
});

describe('layoutLabels leaders', () => {
  it('takes the side with the shorter leader when both are free', () => {
    expect(layoutLabels([input('a', 900, 450)], FRAME)[0]!.side).toBe('right');
    expect(layoutLabels([input('a', 700, 450)], FRAME)[0]!.side).toBe('left');
  });

  it('sets a text right by its dot when the eye fills the view (no silhouette)', () => {
    const slot = layoutLabels([input('fovea', 800, 450)], { ...FRAME, silhouetteRadiusPx: 0 })[0]!;
    const start = leaderStartPx(slot, 120, slot.anchorPx, FRAME);
    expect(Math.hypot(start[0] - 800, start[1] - 450)).toBeCloseTo(FRAME.padPx - FRAME.leaderGapPx);
  });

  it('keeps a label beside a far-out anchor on its near side, whatever the other texts', () => {
    const placedHere = layoutLabels(
      [input('medialRectus', 1400, 300, null, 140), input('vessels', 900, 450, null, 300)],
      FRAME,
    );
    const medial = placedHere.find((slot) => slot.id === 'medialRectus')!;
    expect(medial.side).toBe('right');
    expect(medial.leftPx).toBeCloseTo(1400 + 28);
  });

  it('keeps leaders off texts with anchors past the eye on both sides', () => {
    expectLayoutClear([
      input('belly', 1300, 300),
      input('farBelly', 1420, 330),
      input('front', 900, 400),
      input('iris', 1000, 500),
      input('pupil', 700, 450),
      input('leftBelly', 200, 420),
      input('leftTendon', 380, 600),
      input('edge', 20, 180, null, 160),
    ]);
  });

  it('keeps every leader off every text and every text in the frame, anchors anywhere', () => {
    let seed = 7;
    const next = (): number => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    for (let round = 0; round < 40; round++) {
      expectLayoutClear(
        Array.from({ length: 12 }, (_, i) =>
          input(`p${i}`, 10 + next() * 1580, 10 + next() * 880, null, 80 + next() * 160),
        ),
      );
    }
  });

  it('keeps every text and leader off a panel strip the bounds leave out', () => {
    // A 340 px panel at the left: the free rectangle starts there and the eye centres in it.
    const panelFrame: LayoutFrame = {
      ...FRAME,
      boundsPx: { ...FRAME.boundsPx, x0: 340 },
      centrePx: [970, 450],
    };
    let seed = 11;
    const next = (): number => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    for (let round = 0; round < 40; round++) {
      expectLayoutClear(
        Array.from({ length: 12 }, (_, i) =>
          input(`p${i}`, 350 + next() * 1240, 10 + next() * 880, null, 80 + next() * 160),
        ),
        panelFrame,
      );
    }
  });

  it('moves a label off a side its text no longer fits on once, not back and forth', () => {
    let side: LabelSide | null = 'right';
    const sides: string[] = [];
    for (const x of [1420, 1424, 1426, 1430, 1426, 1423, 1420, 1426]) {
      side = layoutLabels([input('a', x, 450, side)], FRAME)[0]!.side;
      sides.push(side);
    }
    expect(sides.filter((each, i) => i > 0 && each !== sides[i - 1])).toHaveLength(1);
  });

  it('takes a fully facing anchor over a grazing one with a much shorter leader', () => {
    // The Ciliary body through cut=x: a 1 % candidate by the frame edge, full ones over the eye.
    const ciliary = (previous: LayoutInput['previous']): LayoutInput => ({
      id: 'ciliaryBody',
      anchors: [
        { index: 2, px: [1080, 200], facing: 0.01 },
        { index: 4, px: [800, 450], facing: 1 },
      ],
      widthPx: 120,
      previous,
    });
    expect(layoutLabels([ciliary(null)], FRAME)[0]!.anchorIndex).toBe(4);
    expect(layoutLabels([ciliary({ side: 'right', anchorIndex: 2 })], FRAME)[0]!.anchorIndex).toBe(
      4,
    );
  });

  it('keeps its anchor while two candidates trade the lead by a few px', () => {
    let previous: LayoutInput['previous'] = null;
    const chosen: number[] = [];
    for (const s of [3, -3, 2, -2, 3, -3, 1, -1]) {
      const slot: LayoutResult = layoutLabels(
        [
          {
            id: 'a',
            anchors: [
              { index: 0, px: [1000 + s, 400], facing: 1 },
              { index: 1, px: [1000 - s, 500], facing: 1 },
            ],
            widthPx: 120,
            previous,
          },
        ],
        FRAME,
      )[0]!;
      previous = { side: slot.side, anchorIndex: slot.anchorIndex };
      chosen.push(slot.anchorIndex);
    }
    expect(chosen.filter((each, i) => i > 0 && each !== chosen[i - 1]).length).toBeLessThanOrEqual(
      1,
    );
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
