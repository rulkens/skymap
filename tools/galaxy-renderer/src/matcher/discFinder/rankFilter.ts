/** Separable min (`pick = Math.min`) or max filter of a square window, edges clamped. */
export function rankFilter(
  data: Float32Array,
  width: number,
  height: number,
  reach: number,
  pick: (a: number, b: number) => number,
): Float32Array {
  const pass = (
    source: Float32Array,
    along: number,
    across: number,
    step: number,
    lane: number,
  ) => {
    const out = new Float32Array(source.length);
    for (let j = 0; j < across; j++)
      for (let i = 0; i < along; i++) {
        let best = source[j * lane + i * step]!;
        const end = Math.min(along - 1, i + reach);
        for (let k = Math.max(0, i - reach); k <= end; k++)
          best = pick(best, source[j * lane + k * step]!);
        out[j * lane + i * step] = best;
      }
    return out;
  };
  return pass(pass(data, width, height, 1, width), height, width, width, 1);
}
