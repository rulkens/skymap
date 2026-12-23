/** A sample of a curve's old line, in the disc plane, that a reduced line has to keep to. */
export type CurveFitSample = {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly contrast: number;
  readonly unsure: boolean;
};
