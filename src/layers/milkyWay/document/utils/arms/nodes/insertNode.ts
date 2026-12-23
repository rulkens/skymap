import type { GalaxyCurveNode } from '../../../../../../@types/galaxy/GalaxyCurveNode';
import { curveSegment } from './curveSegment';

/** A point added on the line at `at`: the point before it plus the fraction of the stretch. */
export function insertNode(nodes: readonly GalaxyCurveNode[], at: number): GalaxyCurveNode[] {
  const segment = Math.floor(at);
  const node = curveSegment(nodes, segment)(at - segment);
  return [...nodes.slice(0, segment + 1), node, ...nodes.slice(segment + 1)];
}
