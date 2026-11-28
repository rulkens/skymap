import type { LabelSide } from './LabelSide';

/** One label as the layout sees it: where its anchor lands in px and how wide its text is. */
export type LayoutInput = {
  readonly id: string;
  readonly anchorPx: readonly [number, number];
  readonly widthPx: number;
  /** The side it stood on last frame; keeps a label from flipping on a small swing. */
  readonly previousSide: LabelSide | null;
};
