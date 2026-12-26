/** Bulge or bar outline in the trace's disc plane: x along the major axis, y down, 1 = outer radius. */
export type TraceEllipse = {
  readonly x: number;
  readonly y: number;
  /** Semi-axis along `angle`. */
  readonly a: number;
  /** Semi-axis across it. */
  readonly b: number;
  /** Radians, atan2(y, x). */
  readonly angle: number;
};
