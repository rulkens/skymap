import type { GalaxyCurveNode } from '../../../../../src/@types/galaxy/GalaxyCurveNode';
import { sampleCurve } from '../../../../../src/layers/milkyWay/document/utils/arms/nodes/sampleCurve';

/** A curve's own shape, fitted into a `width` x `height` box, as an SVG path. */
export function armThumbPath(
  nodes: readonly GalaxyCurveNode[],
  width: number,
  height: number,
): string {
  const points = sampleCurve(nodes, 0.08).map(
    (n) => [n.radius * Math.cos(n.angle), n.radius * Math.sin(n.angle)] as const,
  );
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const [minX, maxX, minY, maxY] = [
    Math.min(...xs),
    Math.max(...xs),
    Math.min(...ys),
    Math.max(...ys),
  ];
  const k = Math.min((width - 4) / (maxX - minX || 1), (height - 4) / (maxY - minY || 1));
  const x0 = (width - (maxX - minX) * k) / 2;
  const y0 = (height - (maxY - minY) * k) / 2;
  return points
    .map(
      ([x, y], i) =>
        `${i ? 'L' : 'M'}${(x0 + (x - minX) * k).toFixed(1)} ${(y0 + (y - minY) * k).toFixed(1)}`,
    )
    .join('');
}
