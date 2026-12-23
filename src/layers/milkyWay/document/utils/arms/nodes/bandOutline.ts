import type { GalaxyCurveNode } from '../../../../../../@types/galaxy/GalaxyCurveNode';
import { nearestAngle } from '../../../../../../utils/math/nearestAngle';

/** Straight pieces per half circle. */
const CAP_STEPS = 12;

/**
 * The edge of an arm's band, round the whole arm in the disc plane: half a width to each side of
 * the sampled line, and a half circle of that radius past each end point, which is arm too.
 */
export function bandOutline(
  samples: readonly GalaxyCurveNode[],
): { angle: number; radius: number }[] {
  const xy = samples.map(
    (s) => [s.radius * Math.cos(s.angle), s.radius * Math.sin(s.angle)] as const,
  );
  const heading = (i: number): number => {
    const before = xy[Math.max(0, i - 1)]!;
    const after = xy[Math.min(xy.length - 1, i + 1)]!;
    return Math.atan2(after[1] - before[1], after[0] - before[0]);
  };
  const off = (i: number, direction: number): { angle: number; radius: number } => {
    const x = xy[i]![0] + (samples[i]!.width / 2) * Math.cos(direction);
    const y = xy[i]![1] + (samples[i]!.width / 2) * Math.sin(direction);
    return { angle: nearestAngle(Math.atan2(y, x), samples[i]!.angle), radius: Math.hypot(x, y) };
  };
  const side = (turn: number) => samples.map((_, i) => off(i, heading(i) + turn));
  const cap = (i: number, from: number) =>
    Array.from({ length: CAP_STEPS - 1 }, (_, k) => off(i, from - (Math.PI * (k + 1)) / CAP_STEPS));
  const end = samples.length - 1;
  return [
    ...side(Math.PI / 2),
    ...cap(end, heading(end) + Math.PI / 2),
    ...side(-Math.PI / 2).reverse(),
    ...cap(0, heading(0) - Math.PI / 2),
  ];
}
