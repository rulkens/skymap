/** How much of the segment `a`–`b` lies inside the convex polygon `outline` (either winding), in
 * the segment's own units: the segment clipped against each edge's inner half-plane (Cyrus–Beck). */
export function segmentLengthInConvex(
  a: readonly [number, number],
  b: readonly [number, number],
  outline: readonly (readonly [number, number])[],
): number {
  let area = 0;
  outline.forEach((p, i) => {
    const q = outline[(i + 1) % outline.length]!;
    area += p[0] * q[1] - q[0] * p[1];
  });
  const winding = Math.sign(area);
  if (winding === 0) return 0;
  const d = [b[0] - a[0], b[1] - a[1]] as const;
  let enter = 0;
  let leave = 1;
  for (let i = 0; i < outline.length && enter < leave; i++) {
    const p = outline[i]!;
    const q = outline[(i + 1) % outline.length]!;
    const e = [q[0] - p[0], q[1] - p[1]] as const;
    // Inside where winding * (atStart + t * rate) >= 0.
    const atStart = winding * (e[0] * (a[1] - p[1]) - e[1] * (a[0] - p[0]));
    const rate = winding * (e[0] * d[1] - e[1] * d[0]);
    if (rate === 0) {
      if (atStart < 0) return 0;
    } else if (rate > 0) enter = Math.max(enter, -atStart / rate);
    else leave = Math.min(leave, -atStart / rate);
  }
  return Math.max(0, leave - enter) * Math.hypot(d[0], d[1]);
}
