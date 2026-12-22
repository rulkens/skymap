/** One curtain line before it is a spline. */
export type BandLineDraft = {
  /** Where the line starts and ends, as fractions of the tile. */
  readonly from: number;
  readonly to: number;
  /** Its offset from the band's middle, cells, at a cell along it. */
  readonly offset: (x: number) => number;
  /** 0..1. */
  readonly brightness: number;
  /** Whether the flow's vortices sit on it. */
  readonly folds: boolean;
};
