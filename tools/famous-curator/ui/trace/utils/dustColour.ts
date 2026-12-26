/** Heat ramp for a column of mean 1: black, red, orange, white at four times the mean. */
export function dustColour(column: number): [number, number, number] {
  const t = Math.min(1, Math.max(0, column / 4)) ** 0.6;
  return [
    Math.round(255 * Math.min(1, t * 1.8)),
    Math.round(255 * Math.min(1, Math.max(0, t * 1.8 - 0.6))),
    Math.round(255 * Math.min(1, Math.max(0, t * 2.5 - 1.5))),
  ];
}
