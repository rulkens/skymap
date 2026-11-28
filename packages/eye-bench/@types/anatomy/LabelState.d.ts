import type { LabelSide } from './LabelSide';

/** The eased state the host keeps per label between frames. */
export type LabelState = {
  side: LabelSide;
  leftPx: number;
  yPx: number;
  alpha: number;
  /** Where its anchor last landed on screen, kept for a frame the anchor is behind the camera. */
  anchorPx: readonly [number, number];
};
