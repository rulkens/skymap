import type { CutPose } from './CutPose';

/** The shown cut on its way to the Cut rows' plane (`cutMoveStepped`); the frame loop keeps one and
 * draws, labels and picks with its `shownCutPose`. */
export type CutMove = {
  readonly from: CutPose;
  readonly to: CutPose;
  /** False when the move takes the cut off: `to` then lies outside the globe, and the move ends on
   * no cut at all. */
  readonly on: boolean;
  readonly elapsedMs: number;
  readonly durationMs: number;
  /** Since the target last changed: a change soon after the last one is a drag or a held key. */
  readonly sinceChangeMs: number;
};
