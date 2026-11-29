import type { LayoutFrame } from '../../../@types/anatomy/LayoutFrame';
import type { LayoutResult } from '../../../@types/anatomy/LayoutResult';

/** Where a label's leader leaves its text: a gap off the text's edge that faces the anchor, level
 * with the text beside it, or under or over the anchor for a text above or below it. The layout
 * judges leaders from here and the host draws them from here, so both see the same line. */
export function leaderStartPx(
  slot: Pick<LayoutResult, 'side' | 'leftPx' | 'yPx'>,
  widthPx: number,
  anchorPx: readonly [number, number],
  frame: Pick<LayoutFrame, 'lineHeightPx' | 'leaderGapPx'>,
): [number, number] {
  const gap = frame.leaderGapPx;
  if (slot.side === 'left') return [slot.leftPx + widthPx + gap, slot.yPx];
  if (slot.side === 'right') return [slot.leftPx - gap, slot.yPx];
  const x = Math.min(Math.max(anchorPx[0], slot.leftPx), slot.leftPx + widthPx);
  const edge = frame.lineHeightPx / 2 + gap;
  return [x, slot.side === 'above' ? slot.yPx + edge : slot.yPx - edge];
}
