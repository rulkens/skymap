/** fillRing — a ring of values with its invalid entries replaced by a blend of the nearest valid
 *  ones on either side, weighted by how near each is. At least one entry must be valid. */
export function fillRing(values: readonly number[], valid: readonly boolean[]): number[] {
  const count = values.length;
  return values.map((value, index) => {
    if (valid[index]) return value;
    let before = 1;
    while (!valid[(index - before + count) % count]) before += 1;
    let after = 1;
    while (!valid[(index + after) % count]) after += 1;
    const blend = before / (before + after);
    return (
      values[(index - before + count) % count]! * (1 - blend) +
      values[(index + after) % count]! * blend
    );
  });
}
