/** Whether the segment `a`–`b` meets the box [left, top, right, bottom] (Liang–Barsky clip). */
export function segmentMeetsBox(
  a: readonly [number, number],
  b: readonly [number, number],
  box: readonly [number, number, number, number],
): boolean {
  const [left, top, right, bottom] = box;
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  let enter = 0;
  let leave = 1;
  for (const [p, q] of [
    [-dx, a[0] - left],
    [dx, right - a[0]],
    [-dy, a[1] - top],
    [dy, bottom - a[1]],
  ] as const) {
    if (p === 0) {
      if (q < 0) return false;
    } else if (p < 0) enter = Math.max(enter, q / p);
    else leave = Math.min(leave, q / p);
  }
  return enter < leave;
}
