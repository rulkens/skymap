/** A Gaussian of peak 1 with one standard deviation below its centre and another above. */
export function asymmetricGaussian(
  x: number,
  centre: number,
  below: number,
  above: number,
): number {
  const offset = (x - centre) / (x < centre ? below : above);
  return Math.exp(-0.5 * offset * offset);
}
