import type { LayoutResult } from '../../../@types/anatomy/LayoutResult';

/**
 * Which labels must jump to their target this frame so that no two texts overlap: each eases on
 * its own, so two can pass through each other on the way (a side or row swap) although their
 * targets, laid out clear, never meet. Both of an overlapping pair snap, and the check runs again
 * against the snapped boxes until it finds none; with every label snapped it is the clear layout.
 */
export function labelsToSnap(
  eased: readonly Pick<LayoutResult, 'leftPx' | 'yPx'>[],
  targets: readonly Pick<LayoutResult, 'leftPx' | 'yPx'>[],
  widthsPx: readonly number[],
  lineHeightPx: number,
): Set<number> {
  const snapped = new Set<number>();
  const at = (i: number): Pick<LayoutResult, 'leftPx' | 'yPx'> =>
    snapped.has(i) ? targets[i]! : eased[i]!;
  const meet = (i: number, j: number): boolean => {
    const [a, b] = [at(i), at(j)];
    return (
      a.leftPx < b.leftPx + widthsPx[j]! &&
      b.leftPx < a.leftPx + widthsPx[i]! &&
      Math.abs(a.yPx - b.yPx) < lineHeightPx
    );
  };
  for (let changed = true; changed; ) {
    changed = false;
    for (let i = 0; i < eased.length; i++) {
      for (let j = i + 1; j < eased.length; j++) {
        if ((snapped.has(i) && snapped.has(j)) || !meet(i, j)) continue;
        snapped.add(i).add(j);
        changed = true;
      }
    }
  }
  return snapped;
}
