import type { GalaxyArmCurve } from '../../../../../@types/galaxy/GalaxyArmCurve';
import { nearestOnCurve } from './nearestOnCurve';
import { newCurveId } from './newCurveId';

/**
 * Curve `id` cut at point `node`, which both halves keep. The outer half is a new curve at the end
 * of the list, under the id `outer`, and takes the spurs that sit on it.
 */
export function splitCurve(
  arms: readonly GalaxyArmCurve[],
  id: string,
  node: number,
  outer?: string,
): readonly GalaxyArmCurve[] {
  const curve = arms.find((c) => c.id === id);
  if (!curve || node <= 0 || node >= curve.nodes.length - 1) return arms;
  const added = outer ?? newCurveId(arms, curve.kind);
  return [
    ...arms.map((c) => {
      if (c.id === id) return { ...c, nodes: c.nodes.slice(0, node + 1) };
      const onOuter = c.parent === id && nearestOnCurve(curve.nodes, c.nodes[0]!).at > node;
      return onOuter ? { ...c, parent: added } : c;
    }),
    { ...curve, id: added, parent: null, nodes: curve.nodes.slice(node) },
  ];
}
