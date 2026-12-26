/**
 * writeHiLoColumns — split one f64 position into an f32 high part and the f32 remainder, as row
 * `row` of two 3-wide columns. `hi + lo` recovers the position to ~f64 precision, so a
 * shader can subtract the eye from each half and keep sub-km accuracy at 160 AU.
 */

export function writeHiLoColumns(
  src: ArrayLike<number>,
  srcOffset: number,
  hi: { [index: number]: number },
  lo: { [index: number]: number },
  row: number,
): void {
  for (let k = 0; k < 3; k++) {
    const v = src[srcOffset + k]!;
    const high = Math.fround(v);
    hi[row * 3 + k] = high;
    lo[row * 3 + k] = v - high;
  }
}
