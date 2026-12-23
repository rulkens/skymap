import type { Vec2 } from '../../../../../../../packages/shared/src/@types/math/Vec2';
import type { GalaxyCurveNode } from '../../../../../../@types/galaxy/GalaxyCurveNode';
import { nearestAngle } from '../../../../../../utils/math/nearestAngle';

const xy = (n: GalaxyCurveNode): Readonly<Vec2> => [
  n.radius * Math.cos(n.angle),
  n.radius * Math.sin(n.angle),
];

/** Past an end the line is taken to go on as its mirror image through the end point. */
const mirrored = (end: number, inner: number): number => 2 * end - inner;

/**
 * The stretch from `nodes[i]` to the next of the one smooth line through a curve's points:
 * centripetal Catmull-Rom in the disc plane, so it goes through every point, has no corner and
 * no loop between uneven ones, and a point moves only the two stretches on either side.
 * Width and contrast follow a uniform Catmull-Rom, never below 0.
 * The arm tracer repeats this arithmetic in Python (`sampleCurve.py`, not on main yet).
 */
export function curveSegment(
  nodes: readonly GalaxyCurveNode[],
  i: number,
): (u: number) => Omit<GalaxyCurveNode, 'angle'> & { readonly angle: number } {
  const a = nodes[i]!;
  const b = nodes[i + 1]!;
  const before = nodes[i - 1];
  const after = nodes[i + 2];
  const p1 = xy(a);
  const p2 = xy(b);
  const p0: Readonly<Vec2> = before ? xy(before) : [mirrored(p1[0], p2[0]), mirrored(p1[1], p2[1])];
  const p3: Readonly<Vec2> = after ? xy(after) : [mirrored(p2[0], p1[0]), mirrored(p2[1], p1[1])];
  const knot = (p: Readonly<Vec2>, q: Readonly<Vec2>): number =>
    Math.max(1e-6, Math.sqrt(Math.hypot(q[0] - p[0], q[1] - p[1])));
  const d1 = knot(p0, p1);
  const d2 = knot(p1, p2);
  const d3 = knot(p2, p3);
  const tangent = (k: 0 | 1): Readonly<Vec2> => [
    d2 * ((p1[k] - p0[k]) / d1 - (p2[k] - p0[k]) / (d1 + d2) + (p2[k] - p1[k]) / d2),
    d2 * ((p2[k] - p1[k]) / d2 - (p3[k] - p1[k]) / (d2 + d3) + (p3[k] - p2[k]) / d3),
  ];
  const tx = tangent(0);
  const ty = tangent(1);

  return (u) => {
    const u2 = u * u;
    const u3 = u2 * u;
    const hermite = (from: number, m1: number, to: number, m2: number): number =>
      (2 * u3 - 3 * u2 + 1) * from +
      (u3 - 2 * u2 + u) * m1 +
      (3 * u2 - 2 * u3) * to +
      (u3 - u2) * m2;
    const scalar = (key: 'width' | 'contrast'): number => {
      const from = a[key];
      const to = b[key];
      const prior = before ? before[key] : mirrored(from, to);
      const next = after ? after[key] : mirrored(to, from);
      return Math.max(0, hermite(from, (to - prior) / 2, to, (next - from) / 2));
    };
    const x = hermite(p1[0], tx[0], p2[0], tx[1]);
    const y = hermite(p1[1], ty[0], p2[1], ty[1]);
    return {
      angle: nearestAngle(Math.atan2(y, x), a.angle + (b.angle - a.angle) * u),
      radius: Math.hypot(x, y),
      width: scalar('width'),
      contrast: scalar('contrast'),
      // Doubt belongs to the stretch after a point.
      ...(a.unsure ? { unsure: true as const } : {}),
    };
  };
}
