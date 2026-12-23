import { describe, expect, it } from 'vitest';
import type { GalaxyCurveNode } from '../../../../../../../src/@types/galaxy/GalaxyCurveNode';
import { bandOutline } from '../../../../../../../src/layers/milkyWay/document/utils/arms/nodes/bandOutline';
import { closestOnCurve } from '../../../../../../../src/layers/milkyWay/document/utils/arms/nodes/closestOnCurve';
import { insertNode } from '../../../../../../../src/layers/milkyWay/document/utils/arms/nodes/insertNode';
import { reduceNodes } from '../../../../../../../src/layers/milkyWay/document/utils/arms/nodes/reduceNodes';
import { sampleCurve } from '../../../../../../../src/layers/milkyWay/document/utils/arms/nodes/sampleCurve';

const node = (angle: number, radius: number, width = 0.06): GalaxyCurveNode => ({
  angle,
  radius,
  width,
  contrast: 0.5,
});
const place = (n: GalaxyCurveNode): [number, number] => [
  n.radius * Math.cos(n.angle),
  n.radius * Math.sin(n.angle),
];
const distanceTo = (nodes: readonly GalaxyCurveNode[], to: GalaxyCurveNode): number =>
  closestOnCurve(nodes, place(to), place)!.distance;

// Points at very uneven spacing along a spiral.
const uneven = [0, 0.1, 0.9, 1.0, 2.2, 2.35, 3.4].map((a) => node(a, 0.2 * Math.exp(0.3 * a)));
// A fitted curve as tracers write them: many nodes, with some jitter.
const dense = Array.from({ length: 70 }, (_, i) =>
  node(i * 0.06, 0.2 + i * 0.009 + 0.002 * Math.sin(i * 2)),
);

describe('the smooth line through a curve', () => {
  it('passes through every point', () => {
    const samples = sampleCurve(uneven);
    for (const point of uneven) expect(samples).toContain(point);
  });

  it('has no corner and no loop between unevenly spaced points', () => {
    const points = sampleCurve(uneven, 0.001).map(place);
    const headings = points.slice(1).map((p, i) => {
      return Math.atan2(p[1] - points[i]![1], p[0] - points[i]![0]);
    });
    for (let i = 1; i < headings.length; i++) {
      const turn = headings[i]! - headings[i - 1]!;
      expect(Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)))).toBeLessThan(0.04);
    }
  });

  it('barely moves when a point is added on it', () => {
    const hit = closestOnCurve(uneven, place(node(1.6, 0.2 * Math.exp(0.48))), place)!;
    const added = insertNode(uneven, hit.at);
    expect(added).toHaveLength(uneven.length + 1);
    for (const sample of sampleCurve(added)) {
      expect(distanceTo(uneven, sample)).toBeLessThan(0.002);
    }
  });

  it('keeps its course in far fewer points', () => {
    const few = reduceNodes(dense);
    expect(few.length).toBeLessThan(16);
    for (const old of dense) expect(distanceTo(few, old)).toBeLessThan(0.006);
  });

  it('ends its band in a half circle of half the width', () => {
    const edge = bandOutline(sampleCurve([node(0, 0.3), node(0, 0.6)]));
    const x = edge.map((p) => p.radius * Math.cos(p.angle));
    expect(Math.max(...x)).toBeCloseTo(0.63);
    expect(Math.min(...x)).toBeCloseTo(0.27);
  });
});
