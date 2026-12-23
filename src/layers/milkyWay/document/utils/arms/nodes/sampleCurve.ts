import type { GalaxyCurveNode } from '../../../../../../@types/galaxy/GalaxyCurveNode';
import { curveSegment } from './curveSegment';

/**
 * A curve's smooth line as dense nodes, no two further apart than `maxStep` disc radii. Every
 * point is among them. Whatever draws, compares or exports a curve reads it through this.
 */
export function sampleCurve(nodes: readonly GalaxyCurveNode[], maxStep = 0.02): GalaxyCurveNode[] {
  const out: GalaxyCurveNode[] = [];
  for (let i = 0; i + 1 < nodes.length; i++) {
    const a = nodes[i]!;
    const b = nodes[i + 1]!;
    const arc = Math.hypot(b.radius - a.radius, (b.angle - a.angle) * ((a.radius + b.radius) / 2));
    const steps = Math.max(1, Math.ceil(Math.max(arc, Math.abs(b.angle - a.angle) / 4) / maxStep));
    const at = curveSegment(nodes, i);
    out.push(a);
    for (let s = 1; s < steps; s++) out.push(at(s / steps));
  }
  const last = nodes.at(-1);
  if (last) out.push(last);
  return out;
}
