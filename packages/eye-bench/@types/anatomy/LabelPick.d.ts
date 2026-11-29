import type { LabelSide } from './LabelSide';
import type { LayoutAnchor } from './LayoutAnchor';

/** The layout's choice for one label: which candidate anchor its leader joins, and its side. */
export type LabelPick = {
  readonly anchor: LayoutAnchor;
  readonly side: LabelSide;
  /** The text's row, px: beside the eye, the free row nearest the anchor's own. */
  readonly yPx: number;
  /** Where its leader leaves the text (`leaderStartPx`). */
  readonly startPx: readonly [number, number];
};
