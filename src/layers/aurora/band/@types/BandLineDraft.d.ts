/**
 * One curtain line before it is a spline: where it starts and ends (fractions of the tile), its
 * offset from the band's middle at a cell along it, its brightness, and whether it folds.
 */
export type BandLineDraft = readonly [number, number, (x: number) => number, number, boolean];
