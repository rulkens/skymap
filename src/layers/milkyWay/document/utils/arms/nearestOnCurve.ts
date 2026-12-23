import type { GalaxyCurveNode } from '../../../../../@types/galaxy/GalaxyCurveNode';
import { closestOnCurve } from './nodes/closestOnCurve';
import { curveSegment } from './nodes/curveSegment';

const xy = ({ angle, radius }: { angle: number; radius: number }) =>
  [radius * Math.cos(angle), radius * Math.sin(angle)] as const;

/** The place on a curve's line nearest a disc point: `at` as `insertNode` takes it. */
export function nearestOnCurve(
  nodes: readonly GalaxyCurveNode[],
  to: { readonly angle: number; readonly radius: number },
): { at: number; angle: number; radius: number } {
  const { at } = closestOnCurve(nodes, xy(to), xy)!;
  const { angle, radius } = curveSegment(nodes, Math.floor(at))(at - Math.floor(at));
  return { at, angle, radius };
}
