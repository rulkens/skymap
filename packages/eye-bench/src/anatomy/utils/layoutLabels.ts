import type { LabelSide } from '../../../@types/anatomy/LabelSide';
import type { LayoutFrame } from '../../../@types/anatomy/LayoutFrame';
import type { LayoutInput } from '../../../@types/anatomy/LayoutInput';
import type { LayoutResult } from '../../../@types/anatomy/LayoutResult';
import { LABEL_LINE_GAP, SIDE_HYSTERESIS } from '../data/anatomy.constants';
import { segmentLengthInConvex } from './segmentLengthInConvex';
import { uncrossLeaders } from './uncrossLeaders';

/**
 * Puts every label in a column beside the eye, outside its silhouette. A side costs, in px, how far
 * its anchor lies across the split toward the other column plus how much of a level leader to it
 * would cross the cut face; the cheaper side wins, and a label keeps its last side until the other
 * is cheaper by SIDE_HYSTERESIS of the silhouette radius, so a slow orbit never flips it. Within a
 * column a label sits level with its anchor (swapped with a neighbour where their leaders would
 * cross), pushed apart (LABEL_LINE_GAP text heights) and kept inside the frame; labels keep their
 * order by anchor height, so two never swap while they ease to their slots.
 */
export function layoutLabels(inputs: readonly LayoutInput[], frame: LayoutFrame): LayoutResult[] {
  const [width, height] = frame.sizePx;
  const centreX = frame.centrePx[0];
  const keep = frame.silhouetteRadiusPx * SIDE_HYSTERESIS;
  const edge = frame.silhouetteRadiusPx + frame.padPx;
  const edgeXOf = (side: LabelSide): number => (side === 'left' ? centreX - edge : centreX + edge);
  const costOf = (input: LayoutInput, side: LabelSide): number => {
    const across = input.anchorPx[0] - frame.splitXPx;
    const wrongWay = Math.max(0, side === 'left' ? across : -across);
    const overFace =
      frame.cutFacePx === null
        ? 0
        : segmentLengthInConvex(
            input.anchorPx,
            [edgeXOf(side), input.anchorPx[1]],
            frame.cutFacePx,
          );
    return wrongWay + overFace;
  };
  const sideOf = (input: LayoutInput): LabelSide => {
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
  const top = frame.padPx + frame.lineHeightPx / 2;
  const bottom = height - frame.padPx - frame.lineHeightPx / 2;
  const results: LayoutResult[] = [];

  for (const side of ['left', 'right'] as const) {
    const column = inputs
      .filter((input) => sideOf(input) === side)
      .sort((a, b) => a.anchorPx[1] - b.anchorPx[1]);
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
      edgeXOf(side),
    );
    assigned.forEach((anchorIndex, i) => {
      const input = column[anchorIndex]!;
      const leftPx =
        side === 'left'
          ? Math.max(frame.padPx, centreX - edge - input.widthPx)
          : Math.min(width - frame.padPx - input.widthPx, centreX + edge);
      results.push({ id: input.id, side, yPx: ys[i]!, leftPx });
    });
  }
  return results;
}
