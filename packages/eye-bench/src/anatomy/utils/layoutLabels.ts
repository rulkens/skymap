import type { LabelSide } from '../../../@types/anatomy/LabelSide';
import type { LayoutFrame } from '../../../@types/anatomy/LayoutFrame';
import type { LayoutInput } from '../../../@types/anatomy/LayoutInput';
import type { LayoutResult } from '../../../@types/anatomy/LayoutResult';
import { LABEL_LINE_GAP, SIDE_HYSTERESIS } from '../data/anatomy.constants';
import { segmentLengthInConvex } from './segmentLengthInConvex';
import { uncrossLeaders } from './uncrossLeaders';

/**
 * Puts every label in a column beside the eye, outside its silhouette and past every anchor it
 * leads to, so a leader runs from the column's inner edge inward and crosses no text. A label goes
 * to a side where the widest text fits between its anchor and the frame; where both fit, a side
 * costs, in px, how far the anchor lies across the split plus how much of a level leader would
 * cross the cut face, and the cheaper wins. Both choices keep the last side within
 * SIDE_HYSTERESIS of the silhouette radius, so a slow orbit never flips a label back and forth.
 * Within a column a label sits level with its anchor (swapped with a neighbour where their leaders
 * would cross), pushed apart (LABEL_LINE_GAP text heights) and kept inside the frame.
 */
export function layoutLabels(inputs: readonly LayoutInput[], frame: LayoutFrame): LayoutResult[] {
  const [width, height] = frame.sizePx;
  const { padPx } = frame;
  const centreX = frame.centrePx[0];
  const keep = frame.silhouetteRadiusPx * SIDE_HYSTERESIS;
  const edge = frame.silhouetteRadiusPx + padPx;
  const widest = Math.max(0, ...inputs.map((input) => input.widthPx));
  const silhouetteEdgeOf = (side: LabelSide): number =>
    side === 'left' ? centreX - edge : centreX + edge;
  // The room left beside the anchor once the widest text and a pad either side of it are in.
  const slackOf = (input: LayoutInput, side: LabelSide): number =>
    side === 'left'
      ? input.anchorPx[0] - 2 * padPx - widest
      : width - 2 * padPx - widest - input.anchorPx[0];
  const fits = (input: LayoutInput, side: LabelSide): boolean =>
    slackOf(input, side) >= (input.previousSide === null || input.previousSide === side ? 0 : keep);
  const costOf = (input: LayoutInput, side: LabelSide): number => {
    const across = input.anchorPx[0] - frame.splitXPx;
    const wrongWay = Math.max(0, side === 'left' ? across : -across);
    const overFace =
      frame.cutFacePx === null
        ? 0
        : segmentLengthInConvex(
            input.anchorPx,
            [silhouetteEdgeOf(side), input.anchorPx[1]],
            frame.cutFacePx,
          );
    return wrongWay + overFace;
  };
  const sideOf = (input: LayoutInput): LabelSide => {
    const fitsLeft = fits(input, 'left');
    if (fitsLeft !== fits(input, 'right')) return fitsLeft ? 'left' : 'right';
    const left = costOf(input, 'left');
    const right = costOf(input, 'right');
    const raw: LabelSide = left < right ? 'left' : 'right';
    return input.previousSide !== null &&
      input.previousSide !== raw &&
      Math.abs(left - right) < keep
      ? input.previousSide
      : raw;
  };
  const gap = frame.lineHeightPx * LABEL_LINE_GAP;
  const top = padPx + frame.lineHeightPx / 2;
  const bottom = height - padPx - frame.lineHeightPx / 2;
  const results: LayoutResult[] = [];

  for (const side of ['left', 'right'] as const) {
    const column = inputs
      .filter((input) => sideOf(input) === side)
      .sort((a, b) => a.anchorPx[1] - b.anchorPx[1]);
    const xs = column.map((input) => input.anchorPx[0]);
    // The column's inner edge: outside the silhouette and a pad past its outermost anchor, but
    // never so far out that the widest text leaves the frame.
    const innerX =
      side === 'left'
        ? Math.max(padPx + widest, Math.min(silhouetteEdgeOf(side), ...xs.map((x) => x - padPx)))
        : Math.min(
            width - padPx - widest,
            Math.max(silhouetteEdgeOf(side), ...xs.map((x) => x + padPx)),
          );
    const ys = column.map((input) => input.anchorPx[1]);
    ys.forEach((y, i) => {
      ys[i] = Math.max(i === 0 ? top : ys[i - 1]! + gap, y);
    });
    for (let i = ys.length - 1; i >= 0; i--) {
      ys[i] = Math.min(i === ys.length - 1 ? bottom : ys[i + 1]! - gap, ys[i]!);
    }
    const assigned = uncrossLeaders(
      column.map((input) => input.anchorPx),
      ys,
      innerX,
    );
    assigned.forEach((anchorIndex, i) => {
      const input = column[anchorIndex]!;
      const leftPx = side === 'left' ? innerX - input.widthPx : innerX;
      results.push({ id: input.id, side, yPx: ys[i]!, leftPx });
    });
  }
  return results;
}
