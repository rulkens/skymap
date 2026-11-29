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
 * helped: start from the order given and swap any two slots whose leaders cross. `startOf(slot,
 * anchor)` places the leader's start for that anchor's label in that slot. The result lists, per
 * slot, the index into `anchors`; the passes are bounded, as a swap may not shorten both leaders
 * once starts differ per label.
 */
export function uncrossLeaders(
  anchors: readonly (readonly [number, number])[],
  startOf: (slot: number, anchor: number) => readonly [number, number],
): number[] {
  const assigned = anchors.map((_, i) => i);
  for (let pass = 0; pass < anchors.length * anchors.length; pass++) {
    let swapped = false;
    for (let i = 0; i < assigned.length; i++) {
      for (let j = i + 1; j < assigned.length; j++) {
        const a = assigned[i]!;
        const b = assigned[j]!;
        if (cross(startOf(i, a), anchors[a]!, startOf(j, b), anchors[b]!)) {
          [assigned[i], assigned[j]] = [b, a];
          swapped = true;
        }
      }
    }
    if (!swapped) break;
  }
  return assigned;
}
