import { describe, expect, it } from 'vitest';
import type { GalaxyArmCurve } from '../../../../src/@types/galaxy/GalaxyArmCurve';
import type { DiscGeometry } from '../../../../tools/famous-curator/@types/trace/DiscGeometry';
import { ellipsePoint } from '../../../../tools/famous-curator/ui/trace/utils/ellipsePoint';
import { photoToDisc } from '../../../../tools/famous-curator/ui/trace/utils/photoToDisc';
import { discToPhoto } from '../../../../tools/famous-curator/ui/trace/utils/discToPhoto';
import { placeDisc } from '../../../../tools/famous-curator/ui/trace/utils/placeDisc';
import { EMPTY_TRACE_STATE } from '../../../../tools/famous-curator/ui/state/document/documentSlice';
import { widthEnds } from '../../../../tools/famous-curator/ui/trace/utils/widthEnds';

const curve = (angles: number[]): GalaxyArmCurve => ({
  id: `arm-${angles[0]}`,
  look: null,
  kind: 'arm',
  parent: null,
  significance: 1,
  nodes: angles.map((angle) => ({ angle, radius: 0.2 + angle / 20, width: 0.05, contrast: 0.5 })),
});

const from: DiscGeometry = { centerPx: [500, 400], radiusPx: 300, paDeg: 20, axisRatio: 0.6 };
const to: DiscGeometry = { centerPx: [520, 390], radiusPx: 360, paDeg: 75, axisRatio: 0.9 };
const same = { rotationDeg: 0, scale: 1 };

/** Node positions and band thickness, in photo pixels. */
function onPhoto(c: GalaxyArmCurve, disc: DiscGeometry) {
  const at = (angle: number, radius: number) =>
    discToPhoto(disc, same, radius * Math.cos(angle), radius * Math.sin(angle));
  return c.nodes.map((n, i) => {
    const [a, b] = widthEnds(c.nodes, i).map((m) => at(m.angle, m.radius));
    return { centre: at(n.angle, n.radius), width: Math.hypot(a![0] - b![0], a![1] - b![1]) };
  });
}

const pixel = (disc: DiscGeometry, { angle, radius }: { angle: number; radius: number }) =>
  discToPhoto(disc, same, radius * Math.cos(angle), radius * Math.sin(angle));

describe('placeDisc', () => {
  it('keeps a drawn bulge the same photo outline about the new centre', () => {
    const bulge = { a: 0.3, b: 0.15, angle: 0.4 };
    const doc = { ...EMPTY_TRACE_STATE.history.now, centre: [bulge], drawnDisc: from };
    const moved = placeDisc(doc, [], null, { drawnDisc: to }).centre?.[0];
    if (!moved) throw new Error('bulge lost');
    const [cx, cy] = photoToDisc(to, same, ...pixel(from, { angle: 0, radius: 0 }));
    for (const t of [0, 0.1, 0.35, 0.7]) {
      const [px, py] = pixel(from, ellipsePoint({ x: 0, y: 0, ...bulge }, t));
      const [x, y] = photoToDisc(to, same, px, py);
      const dx = x - cx;
      const dy = y - cy;
      const u = dx * Math.cos(moved.angle) + dy * Math.sin(moved.angle);
      const v = dy * Math.cos(moved.angle) - dx * Math.sin(moved.angle);
      expect((u / moved.a) ** 2 + (v / moved.b) ** 2).toBeCloseTo(1, 8);
    }
  });

  it('holds corrected curves where they lie on the photo; automatic ones follow the disc', () => {
    const auto = curve([0, 0.5, 1, 1.5]);
    const drawn = curve([3, 3.5, 4, 4.5]);
    const doc = {
      ...EMPTY_TRACE_STATE.history.now,
      arms: [auto, drawn],
      drawnDisc: from,
    };
    const out = placeDisc(doc, [auto], null, { drawnDisc: to });

    expect(out.arms![0]).toBe(auto);
    const before = onPhoto(drawn, from);
    onPhoto(out.arms![1]!, to).forEach(({ centre, width }, i) => {
      expect(centre[0]).toBeCloseTo(before[i]!.centre[0], 6);
      expect(centre[1]).toBeCloseTo(before[i]!.centre[1], 6);
      // The band's edges are no longer square to it on the new disc: thickness within a few %.
      expect(width / before[i]!.width).toBeGreaterThan(0.8);
      expect(width / before[i]!.width).toBeLessThan(1.25);
    });
  });
});
