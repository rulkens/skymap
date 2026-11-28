import type { LabelSide } from '../../../@types/anatomy/LabelSide';
import type { LayoutFrame } from '../../../@types/anatomy/LayoutFrame';
import type { LayoutInput } from '../../../@types/anatomy/LayoutInput';
import type { LayoutResult } from '../../../@types/anatomy/LayoutResult';
import { LABEL_LINE_GAP, SIDE_HYSTERESIS } from '../data/anatomy.constants';
import { uncrossLeaders } from './uncrossLeaders';

/**
 * Puts every label in a column beside the eye, outside its silhouette: left of the centre or right
 * of it by where its anchor lies, kept on its last side until the anchor is well across
 * (SIDE_HYSTERESIS), so a slow orbit never flips a label. Within a column a label sits level with
 * its anchor (swapped with a neighbour where their leaders would cross), pushed apart (LABEL_LINE_GAP text heights) and kept inside the frame; labels keep their
 * order by anchor height, so two never swap while they ease to their slots.
 */
export function layoutLabels(inputs: readonly LayoutInput[], frame: LayoutFrame): LayoutResult[] {
  const [width, height] = frame.sizePx;
  const centreX = frame.centrePx[0];
  const keep = frame.silhouetteRadiusPx * SIDE_HYSTERESIS;
  const sideOf = (input: LayoutInput): LabelSide => {
    const across = input.anchorPx[0] - frame.splitXPx;
    const raw: LabelSide = across < 0 ? 'left' : 'right';
    return input.previousSide !== null && input.previousSide !== raw && Math.abs(across) < keep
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
    const edge = frame.silhouetteRadiusPx + frame.padPx;
    const edgeX = side === 'left' ? centreX - edge : centreX + edge;
    const assigned = uncrossLeaders(
      column.map((input) => input.anchorPx),
      ys,
      edgeX,
    );
    const placed = assigned.map((anchorIndex) => {
      const input = column[anchorIndex]!;
      const leftPx =
        side === 'left'
          ? Math.max(frame.padPx, centreX - edge - input.widthPx)
          : Math.min(width - frame.padPx - input.widthPx, centreX + edge);
      return { input, leftPx };
    });
    // A label whose text reaches under the panel stays below it. Judged per label and after the
    // slots are assigned, since the text's width and column edge decide whether it does.
    const below =
      frame.avoidPx === null
        ? -Infinity
        : frame.avoidPx.bottom + frame.padPx + frame.lineHeightPx / 2;
    const floors = placed.map(({ input, leftPx }) =>
      frame.avoidPx !== null &&
      leftPx < frame.avoidPx.right + frame.padPx &&
      leftPx + input.widthPx > frame.avoidPx.left - frame.padPx
        ? below
        : -Infinity,
    );
    floors.forEach((floor, i) => {
      ys[i] = Math.max(ys[i]!, floor, i === 0 ? -Infinity : ys[i - 1]! + gap);
    });
    for (let i = ys.length - 1; i >= 0; i--) {
      ys[i] = Math.max(
        floors[i]!,
        Math.min(i === ys.length - 1 ? bottom : ys[i + 1]! - gap, ys[i]!),
      );
    }
    placed.forEach(({ input, leftPx }, i) => {
      results.push({ id: input.id, side, yPx: ys[i]!, leftPx });
    });
  }
  return results;
}
