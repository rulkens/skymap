import type { GalaxyCurveNode } from '../../../../../@types/galaxy/GalaxyCurveNode';
import { CURVE_WIDTH_LIMITS } from '../../../../../data/galaxy/curveLimits.constants';

/** The nodes with node `i`'s width set, within what a band may be. */
export function setNodeWidth(
  nodes: readonly GalaxyCurveNode[],
  i: number,
  width: number,
): GalaxyCurveNode[] {
  const [least, most] = CURVE_WIDTH_LIMITS;
  const kept = Math.min(most, Math.max(least, width));
  return nodes.map((n, j) => (j === i ? { ...n, width: kept } : n));
}
