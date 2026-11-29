import type { LabelSide } from './LabelSide';

/** Where one label's text sits and which of its anchors its leader joins. */
export type LayoutResult = {
  readonly id: string;
  readonly side: LabelSide;
  /** The chosen candidate's index in the part's list, and where it lands, px. */
  readonly anchorIndex: number;
  readonly anchorPx: readonly [number, number];
  /** The text's vertical centre, px. */
  readonly yPx: number;
  /** The text's left edge, px. */
  readonly leftPx: number;
};
