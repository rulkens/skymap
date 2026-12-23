import { describe, expect, it } from 'vitest';
import { discToPhoto } from '../../../../../../tools/famous-curator/ui/trace/utils/discToPhoto';
import { photoToDisc } from '../../../../../../tools/famous-curator/ui/trace/utils/photoToDisc';
import { findGalaxyDisc } from '../../../../../../tools/galaxy-renderer/src/matcher/discFinder/findGalaxyDisc';

const SIZE = 500;
const UNTURNED = { rotationDeg: 0, scale: 1 };
const DISC = { centerPx: [270, 235] as const, radiusPx: 190, paDeg: 30, axisRatio: 0.6 };
const BAR = { angle: (40 * Math.PI) / 180, a: 0.35, b: 0.09 };

/** An exponential disc with a bulge and a bar, inclined, on empty sky with a few stars. */
function barredGalaxy(): { width: number; height: number; data: Float32Array } {
  const data = new Float32Array(SIZE * SIZE);
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      const [u, v] = photoToDisc(DISC, UNTURNED, x, y);
      const r = Math.hypot(u, v);
      const t = Math.atan2(v, u) - BAR.angle;
      const bar = Math.hypot((r * Math.cos(t)) / BAR.a, (r * Math.sin(t)) / BAR.b);
      data[y * SIZE + x] =
        (0.3 * Math.exp(-r / 0.28)) / (1 + Math.exp((r - 1.05) / 0.04)) +
        0.5 * Math.exp(-r / 0.05) +
        0.25 * Math.exp(-(bar ** 4));
    }
  for (const [x, y] of [
    [60, 70],
    [430, 90],
    [300, 260],
  ])
    for (let dy = -2; dy <= 2; dy++)
      for (let dx = -2; dx <= 2; dx++) data[(y! + dy) * SIZE + x! + dx] = 1;
  return { width: SIZE, height: SIZE, data };
}

describe('findGalaxyDisc', () => {
  const found = findGalaxyDisc(barredGalaxy());

  it('finds the centre and ellipse of an inclined disc', () => {
    expect(Math.hypot(found.disc.centerPx[0] - 270, found.disc.centerPx[1] - 235)).toBeLessThan(4);
    expect(Math.abs(found.disc.axisRatio - 0.6)).toBeLessThan(0.07);
    expect(Math.abs(found.disc.paDeg - 30)).toBeLessThan(5);
  });

  it('gives the bar in the disc plane of the found disc', () => {
    const bar = found.bar!;
    // Compare in photo pixels: the found outer radius sets the unit of `bar.a`.
    const [endX, endY] = discToPhoto(
      found.disc,
      UNTURNED,
      bar.a * Math.cos(bar.angle),
      bar.a * Math.sin(bar.angle),
    );
    const [trueX, trueY] = discToPhoto(
      DISC,
      UNTURNED,
      BAR.a * Math.cos(BAR.angle),
      BAR.a * Math.sin(BAR.angle),
    );
    const reach = Math.hypot(trueX - 270, trueY - 235);
    const off = Math.min(
      Math.hypot(endX - trueX, endY - trueY),
      Math.hypot(2 * 270 - endX - trueX, 2 * 235 - endY - trueY),
    );
    expect(off).toBeLessThan(0.3 * reach);
    expect(found.barConfidence).toBeGreaterThan(0.5);
  });
});
