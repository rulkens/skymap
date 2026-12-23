import type { GalaxyOutline } from '../../../../../src/@types/galaxy/GalaxyOutline';
import type { Vec2 } from '../../../../../packages/shared/src/@types/math/Vec2';

/**
 * The outline whose conjugate semi-diameters are `[px, py]` and `[qx, qy]`, `a` the longer. Its
 * `angle` stays on the side of the first, so it may lie anywhere in the full turn.
 */
export function ellipseFromAxes([px, py]: Vec2, [qx, qy]: Vec2): GalaxyOutline {
  const t = 0.5 * Math.atan2(2 * (px * qx + py * qy), px * px + py * py - qx * qx - qy * qy);
  const ux = px * Math.cos(t) + qx * Math.sin(t);
  const uy = py * Math.cos(t) + qy * Math.sin(t);
  return {
    a: Math.hypot(ux, uy),
    b: Math.hypot(qx * Math.cos(t) - px * Math.sin(t), qy * Math.cos(t) - py * Math.sin(t)),
    angle: Math.atan2(uy, ux),
  };
}
