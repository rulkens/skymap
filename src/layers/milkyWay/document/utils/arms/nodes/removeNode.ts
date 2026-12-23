import type { GalaxyCurveNode } from '../../../../../../@types/galaxy/GalaxyCurveNode';

/** The points without point `i`; null when a line needs both that are left. */
export function removeNode(nodes: readonly GalaxyCurveNode[], i: number): GalaxyCurveNode[] | null {
  return nodes.length > 2 && nodes[i] ? nodes.filter((_, at) => at !== i) : null;
}
