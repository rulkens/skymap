import type { GalaxyCurveNode } from '../../../../../../@types/galaxy/GalaxyCurveNode';
import { nearestAngle } from '../../../../../../utils/math/nearestAngle';

/** Point `i` put at `to`, its angle kept on the turn it was on. */
export function moveNode(
  nodes: readonly GalaxyCurveNode[],
  i: number,
  to: { angle: number; radius: number },
): GalaxyCurveNode[] {
  return nodes.map((n, at) =>
    at === i
      ? { ...n, angle: nearestAngle(to.angle, n.angle), radius: Math.max(0.005, to.radius) }
      : n,
  );
}
