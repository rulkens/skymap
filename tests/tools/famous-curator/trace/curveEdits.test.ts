import { describe, expect, it } from 'vitest';
import type { GalaxyArmCurve } from '../../../../src/@types/galaxy/GalaxyArmCurve';
import { applyDrag } from '../../../../tools/famous-curator/ui/trace/utils/applyDrag';
import { EMPTY_TRACE_STATE } from '../../../../tools/famous-curator/ui/state/document/documentSlice';

const curve = (angles: number[]): GalaxyArmCurve => ({
  id: 'arm-1',
  look: null,
  kind: 'arm',
  parent: null,
  significance: 1,
  nodes: angles.map((angle) => ({ angle, radius: 0.2 + angle / 20, width: 0.05, contrast: 0.5 })),
});

describe('curve drags', () => {
  it('keeps the width when a square that stood clear of its point is taken and not moved', () => {
    const doc = { ...EMPTY_TRACE_STATE.history.now, arms: [curve([0, 1])] };
    const { angle, radius, width } = doc.arms[0]!.nodes[0]!;
    // The square sits 0.07 out along the radius, farther than half the width.
    const out = applyDrag(
      doc,
      { type: 'width', curve: 0, node: 0, slack: 0.07 - width / 2 },
      { angle, radius: radius + 0.07 },
    );
    expect(out.arms![0]!.nodes[0]!.width).toBeCloseTo(width);
  });

  it('drags one point and no other', () => {
    const doc = { ...EMPTY_TRACE_STATE.history.now, arms: [curve([0, 1, 2, 3, 4])] };
    const held = doc.arms[0]!.nodes[2]!;
    const out = applyDrag(
      doc,
      { type: 'node', curve: 0, node: 2 },
      { angle: held.angle, radius: held.radius + 0.1 },
    );
    const moved = out.arms![0]!.nodes.map((n, i) => n.radius - doc.arms[0]!.nodes[i]!.radius);
    expect(moved.map((d) => +d.toFixed(3))).toEqual([0, 0, 0.1, 0, 0]);
  });
});
