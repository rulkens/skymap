/** An affine map as its three rows: `out[i] = m[i][0]·x + m[i][1]·y + m[i][2]·z + m[i][3]`. */
export type AffineRows = readonly [
  readonly [number, number, number, number],
  readonly [number, number, number, number],
  readonly [number, number, number, number],
];
