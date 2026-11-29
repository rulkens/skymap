import type { LabelSide } from './LabelSide';

/** The eased state the host keeps per label between frames. */
export type LabelState = {
  side: LabelSide;
  leftPx: number;
  yPx: number;
  alpha: number;
};
