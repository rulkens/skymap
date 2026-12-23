import type { GalaxyCurveNode } from '../../../../../../@types/galaxy/GalaxyCurveNode';
import { curveSegment } from './curveSegment';

/** Samples per stretch, and how near a point an added one may come. */
const STEPS = 24;
const MARGIN = 0.02;

/**
 * Where the line passes closest to `to`, in the plane `place` maps nodes into: `at` is the point
 * before it plus the fraction of the stretch, as `insertNode` takes it.
 */
export function closestOnCurve(
  nodes: readonly GalaxyCurveNode[],
  to: readonly [number, number],
  place: (node: GalaxyCurveNode) => readonly [number, number],
): { at: number; distance: number } | null {
  let best: { at: number; distance: number } | null = null;
  for (let segment = 0; segment + 1 < nodes.length; segment++) {
    const line = curveSegment(nodes, segment);
    let from = place(line(0));
    for (let i = 0; i < STEPS; i++) {
      const till = place(line((i + 1) / STEPS));
      const dx = till[0] - from[0];
      const dy = till[1] - from[1];
      const along = ((to[0] - from[0]) * dx + (to[1] - from[1]) * dy) / (dx * dx + dy * dy || 1);
      const t = Math.max(0, Math.min(1, along));
      const distance = Math.hypot(from[0] + t * dx - to[0], from[1] + t * dy - to[1]);
      if (!best || distance < best.distance) {
        const u = Math.max(MARGIN, Math.min(1 - MARGIN, (i + t) / STEPS));
        best = { at: segment + u, distance };
      }
      from = till;
    }
  }
  return best;
}
