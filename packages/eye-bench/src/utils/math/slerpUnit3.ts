import type { Vec3 } from '../../../../shared/src/@types/math/Vec3';
import { cross3 } from '../../../../shared/src/utils/math/cross3';
import { normalize3 } from '../../../../shared/src/utils/math/normalize3';
import { dot3 } from '../../../../../src/utils/math/dot3';

/** The unit vector `t` of the way from unit `a` to unit `b` along the shorter great circle. Opposite
 * vectors have no shorter arc: they turn about the axis perpendicular to `a` and to the world axis
 * `a` leans on least, so the choice is the same every time. */
export function slerpUnit3(a: Readonly<Vec3>, b: Readonly<Vec3>, t: number): Vec3 {
  const across = cross3(a, b);
  const sin = Math.hypot(...across);
  const angle = Math.atan2(sin, dot3(a, b));
  const least = [0, 1, 2].reduce((m, i) => (Math.abs(a[i]!) < Math.abs(a[m]!) ? i : m), 0);
  const axis: Vec3 =
    sin > 1e-9
      ? [across[0] / sin, across[1] / sin, across[2] / sin]
      : normalize3(cross3(a, [least === 0 ? 1 : 0, least === 1 ? 1 : 0, least === 2 ? 1 : 0]));
  // The axis is perpendicular to `a`, so Rodrigues' turn loses its axis term.
  const side = cross3(axis, a);
  const [c, s] = [Math.cos(angle * t), Math.sin(angle * t)];
  return [a[0] * c + side[0] * s, a[1] * c + side[1] * s, a[2] * c + side[2] * s];
}
