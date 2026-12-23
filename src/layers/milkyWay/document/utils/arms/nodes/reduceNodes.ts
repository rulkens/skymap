import type { CurveFitSample } from '../../../../@types/CurveFitSample';
import type { GalaxyCurveNode } from '../../../../../../@types/galaxy/GalaxyCurveNode';
import { curveSegment } from './curveSegment';
import { dropZigzags } from './dropZigzags';
import { repairWidths } from './repairWidths';
import { nearestAngle } from '../../../../../../utils/math/nearestAngle';

/** Disc radii: how far the new line may leave the smoothed old one. */
const TOLERANCE = 0.004;
const WIDTH_TOLERANCE = 0.15;
// Smoothed away before the fit: a kink narrower than this share of the arm's width.
const SMOOTHING = 0.25;
const STEP = 0.008;
const STEPS = 24;

/** The old line, straight between its nodes in angle and radius, every `STEP` or less. */
function resample(nodes: readonly GalaxyCurveNode[]): CurveFitSample[] {
  const at = (a: GalaxyCurveNode, b: GalaxyCurveNode, t: number): CurveFitSample => {
    const angle = a.angle + (b.angle - a.angle) * t;
    const radius = a.radius + (b.radius - a.radius) * t;
    return {
      x: radius * Math.cos(angle),
      y: radius * Math.sin(angle),
      width: a.width + (b.width - a.width) * t,
      contrast: a.contrast + (b.contrast - a.contrast) * t,
      unsure: a.unsure === true,
    };
  };
  const out: CurveFitSample[] = [];
  for (let i = 0; i + 1 < nodes.length; i++) {
    const a = nodes[i]!;
    const b = nodes[i + 1]!;
    const arc = Math.hypot(b.radius - a.radius, (b.angle - a.angle) * ((a.radius + b.radius) / 2));
    const steps = Math.max(1, Math.ceil(arc / STEP));
    for (let s = 0; s < steps; s++) out.push(at(a, b, s / steps));
  }
  out.push(at(nodes.at(-2)!, nodes.at(-1)!, 1));
  return out;
}

/** A Gaussian along the line, narrowing to nothing at the ends so they stay put. */
function smooth(line: readonly CurveFitSample[]): CurveFitSample[] {
  return line.map((sample, i) => {
    const sigma = Math.max(1, (SMOOTHING * sample.width) / STEP);
    const reach = Math.min(Math.ceil(2.5 * sigma), i, line.length - 1 - i);
    let x = 0;
    let y = 0;
    let width = 0;
    let total = 0;
    for (let k = -reach; k <= reach; k++) {
      const weight = Math.exp(-0.5 * (k / sigma) ** 2);
      x += weight * line[i + k]!.x;
      y += weight * line[i + k]!.y;
      width += weight * line[i + k]!.width;
      total += weight;
    }
    return { ...sample, x: x / total, y: y / total, width: width / total };
  });
}

const place = (n: GalaxyCurveNode): [number, number] => [
  n.radius * Math.cos(n.angle),
  n.radius * Math.sin(n.angle),
];

/**
 * A densely noded curve as the few points whose smooth line keeps its course: points are taken
 * from the smoothed old line, worst-served first, then any that turn out spare are dropped.
 */
export function reduceNodes(nodes: readonly GalaxyCurveNode[]): GalaxyCurveNode[] {
  if (nodes.length <= 3) return [...nodes];
  const line = smooth(resample(dropZigzags(repairWidths(nodes))));
  const angles: number[] = [];
  for (const [i, s] of line.entries()) {
    angles.push(nearestAngle(Math.atan2(s.y, s.x), angles[i - 1] ?? nodes[0]!.angle));
  }
  const through = (chosen: readonly number[]): GalaxyCurveNode[] =>
    chosen.map((i, k) => {
      const stretch = line.slice(i, chosen[k + 1] ?? i + 1);
      const s = line[i]!;
      return {
        angle: angles[i]!,
        radius: Math.hypot(s.x, s.y),
        width: s.width,
        contrast: s.contrast,
        ...(stretch.filter((p) => p.unsure).length * 2 > stretch.length
          ? { unsure: true as const }
          : {}),
      };
    });
  /** The sample the points serve worst, and by how many tolerances. */
  const worst = (chosen: readonly number[]): { at: number; error: number } => {
    const points = through(chosen);
    const drawn = chosen.slice(1).map((_, k) => {
      const stretch = curveSegment(points, k);
      return Array.from({ length: STEPS + 1 }, (_, i) => {
        const node = stretch(i / STEPS);
        return { at: place(node), width: node.width };
      });
    });
    let out = { at: 0, error: 0 };
    let k = 0;
    for (const [i, s] of line.entries()) {
      while (k < drawn.length - 1 && i > chosen[k + 1]!) k++;
      // Only the stretches around the sample's own can be nearest to it.
      let near = { distance: Infinity, width: 0 };
      for (const stretch of drawn.slice(Math.max(0, k - 1), k + 2)) {
        for (let j = 0; j < STEPS; j++) {
          const from = stretch[j]!;
          const till = stretch[j + 1]!;
          const dx = till.at[0] - from.at[0];
          const dy = till.at[1] - from.at[1];
          const along =
            ((s.x - from.at[0]) * dx + (s.y - from.at[1]) * dy) / (dx * dx + dy * dy || 1);
          const t = Math.max(0, Math.min(1, along));
          const distance = Math.hypot(from.at[0] + t * dx - s.x, from.at[1] + t * dy - s.y);
          if (distance < near.distance) {
            near = { distance, width: from.width + (till.width - from.width) * t };
          }
        }
      }
      const error = Math.max(
        near.distance / TOLERANCE,
        Math.abs(near.width - s.width) / (WIDTH_TOLERANCE * s.width || 1),
      );
      if (error > out.error && !chosen.includes(i)) out = { at: i, error };
    }
    return out;
  };

  let chosen = [0, line.length - 1];
  for (let next = worst(chosen); next.error > 1; next = worst(chosen)) {
    chosen = [...chosen, next.at].sort((a, b) => a - b);
  }
  for (let k = 1; k < chosen.length - 1; ) {
    const fewer = chosen.filter((_, i) => i !== k);
    if (worst(fewer).error <= 1) chosen = fewer;
    else k++;
  }
  return through(chosen);
}
