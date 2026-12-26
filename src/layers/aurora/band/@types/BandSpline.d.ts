/**
 * One curtain centre line in band coordinates (cells: x around the oval, y across the band). It
 * is seeded as an open Catmull-Rom spline and then carried by the band's flow as a polyline, so
 * `points` is where the curtain is at the current stage. `labels` stays with the material: each
 * point's distance along the line as it was seeded, km, which the pleats ride on.
 */
export type BandSpline = {
  /** x, y pairs. */
  points: Float64Array;
  labels: Float64Array;
  /** 0..1. */
  readonly brightness: number;
  /** Relative brightness along the line, one value every BAND_PATCH_KM of label, about 1. */
  readonly patches: Float64Array;
  /** Whether the flow's vortices sit on this line and fold it; the others stay near straight. */
  readonly folds: boolean;
};
