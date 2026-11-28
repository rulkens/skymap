import { expect, it } from 'vitest';

import { encodeOctLayerCodes } from '../../../../tools/utils/eye/encodeOctLayerCodes';

it('round-trips fractional rows to half a code and refuses depths off the 16-bit range', () => {
  const rows = [0, 1, 312.3456, 639.99];
  const back = Array.from(encodeOctLayerCodes(rows, 64), (code) => code / 64);
  back.forEach((row, i) => expect(Math.abs(row - rows[i]!)).toBeLessThanOrEqual(1 / 128));
  expect(() => encodeOctLayerCodes([-0.1], 64)).toThrow(/16-bit/);
  expect(() => encodeOctLayerCodes([1024], 64)).toThrow(/16-bit/);
  expect(() => encodeOctLayerCodes([Number.NaN], 64)).toThrow(/16-bit/);
});
