/** A galaxy's disc on the loaded image: the recipe's disk block with its axis ratio resolved. */
export type DiscGeometry = {
  readonly centerPx: readonly [number, number];
  readonly radiusPx: number;
  readonly paDeg: number;
  readonly axisRatio: number;
};
