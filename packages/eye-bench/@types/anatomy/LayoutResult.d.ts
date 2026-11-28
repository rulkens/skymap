import type { LabelSide } from './LabelSide';

/** Where one label's text sits; its leader joins the text's near edge. */
export type LayoutResult = {
  readonly id: string;
  readonly side: LabelSide;
  /** The text's vertical centre, px. */
  readonly yPx: number;
  /** The text's left edge, px. */
  readonly leftPx: number;
};
