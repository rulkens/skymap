/**
 * The relief's G B are a unit normal's x y: a plain byte mean of a tilted and a flat normal keeps
 * a shortened vector, so the halved map would understate every slope.
 */
import { expect, it } from 'vitest';

import { halveRetinaRelief } from '../../../../tools/utils/eye/halveRetinaRelief';

const SCALE = 0.24;
const byteOf = (x: number) => Math.round(128 + (x / SCALE) * 127);

it('renormalises the averaged normal and averages oxygenation and height as data', () => {
  // Two texels tilted 0.2 along x, two flat; height 0 and 255, oxygenation 0 and 255.
  const tilted = [255, byteOf(0.2), 128, 0];
  const flat = [0, 128, 128, 255];
  const out = halveRetinaRelief(
    Uint8Array.from([...tilted, ...tilted, ...flat, ...flat]),
    2,
    SCALE,
  );
  const tilt = ((byteOf(0.2) - 128) / 127) * SCALE;
  const x = tilt / Math.hypot(tilt, Math.sqrt(1 - tilt * tilt) + 1);
  expect([...out]).toEqual([128, byteOf(x), 128, 128]);
});
