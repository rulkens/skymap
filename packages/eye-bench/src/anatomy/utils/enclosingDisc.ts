import type { ScreenDisc } from '../../../@types/anatomy/ScreenDisc';

/** The smallest disc holding both `a` and `b`. */
export function enclosingDisc(a: ScreenDisc, b: ScreenDisc): ScreenDisc {
  const [dx, dy] = [b.centrePx[0] - a.centrePx[0], b.centrePx[1] - a.centrePx[1]];
  const d = Math.hypot(dx, dy);
  if (d + b.radiusPx <= a.radiusPx) return a;
  if (d + a.radiusPx <= b.radiusPx) return b;
  const radiusPx = (d + a.radiusPx + b.radiusPx) / 2;
  const t = (radiusPx - a.radiusPx) / d;
  return { centrePx: [a.centrePx[0] + t * dx, a.centrePx[1] + t * dy], radiusPx };
}
