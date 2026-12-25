import { describe, expect, it } from 'vitest';
import { discToPhoto } from '../../../../../tools/famous-curator/ui/trace/utils/discToPhoto';
import { ellipseBetweenDiscs } from '../../../../../tools/famous-curator/ui/discFinder/utils/ellipseBetweenDiscs';

describe('ellipseBetweenDiscs', () => {
  // A proposed bar must land on the same photo pixels in a view whose disc and alignment differ.
  it('keeps the ellipse on the same photo pixels', () => {
    const from = { centerPx: [200, 180] as const, radiusPx: 100, paDeg: 25, axisRatio: 0.6 };
    const to = { centerPx: [210, 170] as const, radiusPx: 130, paDeg: 70, axisRatio: 0.8 };
    const alignment = { rotationDeg: 40, scale: 1.2 };
    const bar = { x: 0.05, y: -0.02, a: 0.4, b: 0.15, angle: 0.7 };
    const moved = ellipseBetweenDiscs(bar, from, to, alignment);

    const end = (e: typeof bar) =>
      [-1, 1].map((s) => [e.x + s * e.a * Math.cos(e.angle), e.y + s * e.a * Math.sin(e.angle)]);
    const unturned = { rotationDeg: 0, scale: 1 };
    // Every end of the moved major axis lies on the original ellipse's outline in the photo.
    for (const [x, y] of end(moved)) {
      const [px, py] = discToPhoto(to, alignment, x!, y!);
      let nearest = Infinity;
      for (let t = 0; t < 2 * Math.PI; t += 0.002) {
        const u = bar.a * Math.cos(t);
        const v = bar.b * Math.sin(t);
        const [qx, qy] = discToPhoto(
          from,
          unturned,
          bar.x + u * Math.cos(bar.angle) - v * Math.sin(bar.angle),
          bar.y + u * Math.sin(bar.angle) + v * Math.cos(bar.angle),
        );
        nearest = Math.min(nearest, Math.hypot(px - qx, py - qy));
      }
      expect(nearest).toBeLessThan(0.3);
    }
  });
});
