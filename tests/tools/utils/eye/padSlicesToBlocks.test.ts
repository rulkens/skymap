import { expect, it } from 'vitest';

import { padSlicesToBlocks } from '../../../../tools/utils/eye/padSlicesToBlocks';

it('repeats each slice’s last column and row into the padding, slice by slice', () => {
  // Two 3x2 slices, value = 10 * z + 3 * y + x.
  const r8 = Uint8Array.from({ length: 12 }, (_, i) => 10 * Math.floor(i / 6) + (i % 6));
  const out = padSlicesToBlocks(r8, [3, 2, 2], [4, 4, 2]);
  const at = (x: number, y: number, z: number) => out[z * 16 + y * 4 + x];
  expect([at(0, 0, 0), at(2, 1, 0), at(3, 1, 0), at(3, 3, 0)]).toEqual([0, 5, 5, 5]);
  expect([at(0, 3, 1), at(1, 0, 1), at(3, 0, 1)]).toEqual([13, 11, 12]);
});
