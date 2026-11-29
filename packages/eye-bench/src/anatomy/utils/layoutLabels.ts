import type { LabelPick } from '../../../@types/anatomy/LabelPick';
import type { LabelSide } from '../../../@types/anatomy/LabelSide';
import type { LayoutAnchor } from '../../../@types/anatomy/LayoutAnchor';
import type { LayoutFrame } from '../../../@types/anatomy/LayoutFrame';
import type { LayoutInput } from '../../../@types/anatomy/LayoutInput';
import type { LayoutResult } from '../../../@types/anatomy/LayoutResult';
import { LABEL_HYSTERESIS, LABEL_LINE_GAP } from '../data/anatomy.constants';
import { leaderStartPx } from './leaderStartPx';
import { segmentLengthInConvex } from './segmentLengthInConvex';
import { segmentMeetsBox } from './segmentMeetsBox';
import { uncrossLeaders } from './uncrossLeaders';

const SIDES: readonly LabelSide[] = ['left', 'right', 'above', 'below'];
const NONE: ReadonlySet<string> = new Set();

/**
 * Gives each label the candidate anchor and side with the shortest leader, among those whose text
 * stays inside the frame's bounds and clear of the silhouette (else as far out as they allow, past the
 * anchor), a fully facing anchor before any in its fade. A px over the cut face counts double; a
 * grazing anchor, and each dot of another label too close to this one's or lying on this one's leader (or this dot on its), cost one hysteresis margin (LABEL_HYSTERESIS of the silhouette radius). A label keeps
 * last frame's choice until another is cheaper by that margin, and a side it does not stand on must
 * fit with that margin to spare. Beside the eye a text takes the free row nearest its anchor, a line
 * from the rows labels chosen before it hold, and its leader is judged from there; then any label
 * whose leader meets a text, or whose text meets another, gives up that choice and all are placed again.
 */
export function layoutLabels(inputs: readonly LayoutInput[], frame: LayoutFrame): LayoutResult[] {
  const { x0, y0, x1, y1 } = frame.boundsPx;
  const { padPx: pad, lineHeightPx } = frame;
  const [cx, cy] = frame.centrePx;
  const radius = frame.silhouetteRadiusPx;
  // With no silhouette (camera inside), half the frame stands in for its radius.
  const keep = (radius > 0 ? radius : Math.min(x1 - x0, y1 - y0) / 2) * LABEL_HYSTERESIS;
  const half = lineHeightPx / 2;
  const top = y0 + pad + half;
  const bottom = y1 - pad - half;
  const byId = new Map(inputs.map((input) => [input.id, input]));
  const widthOf = (id: string): number => byId.get(id)!.widthPx;

  // Half the silhouette's width at the text row nearest its centre: a text beside it clears that.
  const chordAt = (y: number): number => {
    const dy = Math.max(0, Math.abs(y - cy) - half);
    return dy < radius ? Math.sqrt(radius ** 2 - dy ** 2) : 0;
  };
  const slotOf = (input: LayoutInput, anchor: LayoutAnchor, side: LabelSide, yPx: number) => {
    const [ax, ay] = anchor.px;
    const w = input.widthPx;
    const base = { id: input.id, side, anchorIndex: anchor.index, anchorPx: anchor.px };
    if (side === 'right') {
      const leftPx = Math.max(ax + pad, Math.min(cx + chordAt(yPx) + pad, x1 - pad - w));
      return { ...base, yPx, leftPx };
    }
    if (side === 'left') {
      const rightPx = Math.min(ax - pad, Math.max(cx - chordAt(yPx) - pad, x0 + pad + w));
      return { ...base, yPx, leftPx: rightPx - w };
    }
    const leftPx = Math.min(Math.max(ax - w / 2, x0 + pad), x1 - pad - w);
    return { ...base, yPx: side === 'above' ? ay - pad - half : ay + pad + half, leftPx };
  };
  const boxOf = (slot: LayoutResult): readonly [number, number, number, number] => [
    slot.leftPx,
    slot.yPx - half,
    slot.leftPx + widthOf(slot.id),
    slot.yPx + half,
  ];
  const onDisc = ([left, boxTop, right, boxBottom]: readonly [
    number,
    number,
    number,
    number,
  ]): boolean =>
    Math.hypot(
      Math.min(Math.max(cx, left), right) - cx,
      Math.min(Math.max(cy, boxTop), boxBottom) - cy,
    ) < radius;
  const fits = (slot: LayoutResult, margin: number): boolean => {
    const box = boxOf(slot);
    if (box[0] < x0 + pad - 1e-6 || box[2] > x1 - pad + 1e-6) return false;
    if (slot.side === 'left') return box[0] >= x0 + margin;
    if (slot.side === 'right') return box[2] <= x1 - margin;
    if (onDisc(box)) return false;
    return slot.side === 'above' ? box[1] >= y0 + margin : box[3] <= y1 - margin;
  };
  // Whether `p` lies within half a pad of the segment a–b: a dot there reads as that leader's.
  const onLeader = (
    p: readonly [number, number],
    a: readonly [number, number],
    b: readonly [number, number],
  ): boolean => {
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const t = Math.min(
      1,
      Math.max(0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)),
    );
    return Math.hypot(a[0] + t * dx - p[0], a[1] + t * dy - p[1]) < pad / 2;
  };
  const costOf = (
    anchor: LayoutAnchor,
    start: readonly [number, number],
    dots: readonly LabelPick[],
  ): number => {
    const length = Math.hypot(start[0] - anchor.px[0], start[1] - anchor.px[1]);
    const overFace =
      frame.cutFacePx === null ? 0 : segmentLengthInConvex(anchor.px, start, frame.cutFacePx);
    // A margin per clash with a label chosen before: dots too close, or one dot on the other's leader.
    const clashes = dots.filter(
      (dot) =>
        Math.hypot(dot.anchor.px[0] - anchor.px[0], dot.anchor.px[1] - anchor.px[1]) < pad ||
        onLeader(dot.anchor.px, start, anchor.px) ||
        onLeader(anchor.px, dot.startPx, dot.anchor.px),
    ).length;
    return length + overFace + (1 - anchor.facing + clashes) * keep;
  };
  const gap = lineHeightPx * LABEL_LINE_GAP;
  // The row nearest `y` that keeps a line gap to every row taken on that side; null when full.
  const freeRowNear = (y: number, taken: readonly number[]): number | null => {
    let row: number | null = null;
    for (let k = -1; k < 2 * taken.length; k++) {
      const wanted = k < 0 ? y : taken[k >> 1]! + (k & 1 ? gap : -gap);
      const c = Math.min(Math.max(wanted, top), bottom);
      if (row !== null && Math.abs(c - y) >= Math.abs(row - y)) continue;
      if (!taken.some((t) => Math.abs(c - t) < gap - 1e-6)) row = c;
    }
    return row;
  };
  const choose = (
    input: LayoutInput,
    banned: ReadonlySet<string>,
    dots: readonly LabelPick[],
  ): LabelPick | null => {
    const previous = input.previous;
    // A label's alpha is its anchor's facing, so the clearly visible spot (facing 1) wins outright:
    // one still in its fade is a choice only where no fully facing one fits.
    const fadingOf = (pick: LabelPick | null): number =>
      pick === null ? Infinity : pick.anchor.facing < 1 ? 1 : 0;
    let best: LabelPick | null = null;
    let bestCost = Infinity;
    let kept: LabelPick | null = null;
    let keptCost = Infinity;
    const rowsOf = (side: LabelSide): number[] =>
      dots.filter((dot) => dot.side === side).map((dot) => dot.yPx);
    const rows = { left: rowsOf('left'), right: rowsOf('right') };
    for (const anchor of input.anchors) {
      for (const side of SIDES) {
        if (banned.size > 0 && banned.has(`${anchor.index}:${side}`)) continue;
        // Beside the eye, the leader is judged from the row the text will get, not the one it wants.
        const yPx =
          side === 'left' || side === 'right'
            ? freeRowNear(anchor.px[1], rows[side])
            : anchor.px[1];
        if (yPx === null) continue;
        const slot = slotOf(input, anchor, side, yPx);
        if (!fits(slot, previous === null || previous.side === side ? pad : pad + keep)) continue;
        const startPx = leaderStartPx(slot, input.widthPx, anchor.px, frame);
        const cost = costOf(anchor, startPx, dots);
        const pick = { anchor, side, yPx: slot.yPx, startPx };
        const fading = fadingOf(pick);
        if (fading < fadingOf(best) || (fading === fadingOf(best) && cost < bestCost)) {
          [best, bestCost] = [pick, cost];
        }
        if (previous?.side === side && previous.anchorIndex === anchor.index) {
          [kept, keptCost] = [pick, cost];
        }
      }
    }
    return kept !== null && fadingOf(kept) === fadingOf(best) && keptCost <= bestCost + keep
      ? kept
      : best;
  };
  // Single-anchor labels choose first, so a free one keeps off their fixed dots.
  const order = [...inputs].sort((a, b) => a.anchors.length - b.anchors.length);

  const place = (bans: ReadonlyMap<string, ReadonlySet<string>>): LayoutResult[] => {
    const chosen = new Map<string, LabelPick>();
    for (const input of order) {
      const pick = choose(input, bans.get(input.id) ?? NONE, [...chosen.values()]);
      if (pick !== null) chosen.set(input.id, pick);
    }
    const results: LayoutResult[] = [];
    for (const side of ['left', 'right'] as const) {
      const column = inputs
        .filter((input) => chosen.get(input.id)?.side === side)
        .sort((a, b) => chosen.get(a.id)!.yPx - chosen.get(b.id)!.yPx);
      const anchorOf = (k: number): LayoutAnchor => chosen.get(column[k]!.id)!.anchor;
      const ys = column.map((input) => chosen.get(input.id)!.yPx);
      const slotAt = (slot: number, k: number): LayoutResult =>
        slotOf(column[k]!, anchorOf(k), side, ys[slot]!);
      const assigned = uncrossLeaders(
        column.map((_, k) => anchorOf(k).px),
        (slot, k) => leaderStartPx(slotAt(slot, k), column[k]!.widthPx, anchorOf(k).px, frame),
      );
      assigned.forEach((k, slot) => results.push(slotAt(slot, k)));
    }
    for (const input of inputs) {
      const pick = chosen.get(input.id);
      if (pick !== undefined && (pick.side === 'above' || pick.side === 'below')) {
        results.push(slotOf(input, pick.anchor, pick.side, 0));
      }
    }
    return results;
  };
  const offenderOf = (results: readonly LayoutResult[]): LayoutResult | null => {
    const boxes = results.map(boxOf);
    for (let i = 0; i < results.length; i++) {
      const slot = results[i]!;
      const start = leaderStartPx(slot, widthOf(slot.id), slot.anchorPx, frame);
      if (boxes.some((box) => segmentMeetsBox(start, slot.anchorPx, box))) return slot;
      const [l, t, r, b] = boxes[i]!;
      if (boxes.slice(0, i).some(([l2, t2, r2, b2]) => l < r2 && l2 < r && t < b2 && t2 < b)) {
        return slot;
      }
    }
    return null;
  };

  const bans = new Map<string, Set<string>>();
  for (let round = 0; ; round++) {
    const results = place(bans);
    const offender = offenderOf(results);
    if (offender === null) return results;
    const banned = bans.get(offender.id) ?? new Set<string>();
    // Past a few rounds per label, an offender is dropped whole rather than tried pair by pair.
    if (round < 4 * inputs.length) banned.add(`${offender.anchorIndex}:${offender.side}`);
    else
      byId
        .get(offender.id)!
        .anchors.forEach((a) => SIDES.forEach((s) => banned.add(`${a.index}:${s}`)));
    bans.set(offender.id, banned);
  }
}
