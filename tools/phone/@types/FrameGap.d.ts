/** The longest stretch between two screencast frames, ms on the caller's clock. */
export type FrameGap = {
  readonly startMs: number;
  readonly lengthMs: number;
};
