import type { LabelSide } from './LabelSide';

/** The eased state the host keeps per label between frames. */
export type LabelState = {
  side: LabelSide;
  /** The candidate anchor the leader joins, by its index in the part's list. */
  anchorIndex: number;
  leftPx: number;
  yPx: number;
  alpha: number;
};
