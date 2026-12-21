/** smoothRing — one (1, 2, 1) / 4 pass around a ring of values. */
export function smoothRing(values: readonly number[]): number[] {
  const count = values.length;
  return values.map(
    (value, index) =>
      (values[(index - 1 + count) % count]! + 2 * value + values[(index + 1) % count]!) / 4,
  );
}
