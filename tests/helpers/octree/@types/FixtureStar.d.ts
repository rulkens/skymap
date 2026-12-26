export type FixtureStar = {
  /** Position as a fraction of the node's box, each axis in [0, 1). */
  frac: readonly [number, number, number];
  absMag: number;
  colourIndex: number;
};
