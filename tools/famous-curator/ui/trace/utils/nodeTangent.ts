import type { GalaxyCurveNode } from '../../../../../src/@types/galaxy/GalaxyCurveNode';
import { curveSegment } from '../../../../../src/layers/milkyWay/document/utils/arms/nodes/curveSegment';

/** Two places on the line just either side of point `i`, one of them the point at an end. */
export function nodeTangent(
  nodes: readonly GalaxyCurveNode[],
  i: number,
): [GalaxyCurveNode, GalaxyCurveNode] {
  return [
    i > 0 ? curveSegment(nodes, i - 1)(0.95) : nodes[i]!,
    i < nodes.length - 1 ? curveSegment(nodes, i)(0.05) : nodes[i]!,
  ];
}
