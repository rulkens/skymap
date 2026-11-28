const turn = (
  a: readonly [number, number],
  b: readonly [number, number],
  c: readonly [number, number],
): number => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));

const cross = (
  a: readonly [number, number],
  b: readonly [number, number],
  c: readonly [number, number],
  d: readonly [number, number],
): boolean => turn(a, b, c) * turn(a, b, d) < 0 && turn(c, d, a) * turn(c, d, b) < 0;

/**
 * Which anchor each slot of a column leads to, so that no two leaders cross where that can be
 * helped: start from the order given and swap any two slots whose leaders cross, which shortens
 * both and so ends. `slotYs[i]` and `edgeX` place slot i's leader start; the result lists, per
 * slot, the index into `anchors`.
 */
export function uncrossLeaders(
  anchors: readonly (readonly [number, number])[],
  slotYs: readonly number[],
  edgeX: number,
): number[] {
  const assigned = anchors.map((_, i) => i);
  const start = (slot: number): [number, number] => [edgeX, slotYs[slot]!];
  for (let pass = 0; pass < anchors.length * anchors.length; pass++) {
    let swapped = false;
    for (let i = 0; i < assigned.length; i++) {
      for (let j = i + 1; j < assigned.length; j++) {
        if (cross(start(i), anchors[assigned[i]!]!, start(j), anchors[assigned[j]!]!)) {
          [assigned[i], assigned[j]] = [assigned[j]!, assigned[i]!];
          swapped = true;
        }
      }
    }
    if (!swapped) break;
  }
  return assigned;
}
