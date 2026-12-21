/** openCatmullRom — a point on the open uniform Catmull-Rom spline through `points`. `position`
 *  runs 0..points.length - 1; a whole number lands on that control point. The end points stand
 *  in for the missing neighbours, so the curve stops on them. */

import type { Vec2 } from '../../../../../packages/shared/src/@types/math/Vec2';

export function openCatmullRom(points: readonly Vec2[], position: number): Vec2 {
  const last = points.length - 1;
  const segment = Math.min(Math.max(Math.floor(position), 0), last - 1);
  const along = position - segment;
  const at = (offset: number): Vec2 => points[Math.min(Math.max(segment + offset, 0), last)]!;
  const before = at(-1);
  const start = at(0);
  const end = at(1);
  const after = at(2);
  const axis = (index: 0 | 1): number =>
    0.5 *
    (2 * start[index] +
      (end[index] - before[index]) * along +
      (2 * before[index] - 5 * start[index] + 4 * end[index] - after[index]) * along * along +
      (3 * start[index] - before[index] - 3 * end[index] + after[index]) * along * along * along);
  return [axis(0), axis(1)];
}
