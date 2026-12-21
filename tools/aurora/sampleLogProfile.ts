/** sampleLogProfile — a positive profile given on uneven heights, read at one height by
 *  interpolating its logarithm (such profiles fall off exponentially, so this follows them). */
export function sampleLogProfile(
  heightsKm: readonly number[],
  values: readonly number[],
  heightKm: number,
): number {
  let above = 1;
  while (above < heightsKm.length - 1 && heightsKm[above]! < heightKm) above += 1;
  const blend = (heightKm - heightsKm[above - 1]!) / (heightsKm[above]! - heightsKm[above - 1]!);
  return Math.exp(Math.log(values[above - 1]!) * (1 - blend) + Math.log(values[above]!) * blend);
}
