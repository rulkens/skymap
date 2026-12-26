import type { GalaxyCurveNode } from '../../../../../src/@types/galaxy/GalaxyCurveNode';
import type { TraceMark } from '../../../../@types/galaxyStructure/TraceMark';
import { nodeTangent } from './nodeTangent';
import { nearestAngle } from '../../../../../src/utils/math/nearestAngle';

/** The two points half a width from node `i`, across the curve. */
export function widthEnds(nodes: readonly GalaxyCurveNode[], i: number): TraceMark[] {
  const n = nodes[i]!;
  const [a, b] = nodeTangent(nodes, i);
  const tx = b.radius * Math.cos(b.angle) - a.radius * Math.cos(a.angle);
  const ty = b.radius * Math.sin(b.angle) - a.radius * Math.sin(a.angle);
  const half = n.width / 2 / (Math.hypot(tx, ty) || 1);
  return [1, -1].map((side) => {
    const x = n.radius * Math.cos(n.angle) - ty * half * side;
    const y = n.radius * Math.sin(n.angle) + tx * half * side;
    return { angle: nearestAngle(Math.atan2(y, x), n.angle), radius: Math.hypot(x, y) };
  });
}
