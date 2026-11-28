/**
 * The OCT volume's coarser mips are partial blocks (75 texels is 12.5 ASTC 6x6 blocks); the
 * pyramid's own levelByteLength undercounts them, and a short file fails writeTexture.
 */
import { expect, it } from 'vitest';

import { blockAlignedLevel } from '../../../../tools/utils/eye/blockAlignedLevel';

it('rounds a partial mip up to whole blocks in x and y, never in z', () => {
  expect(blockAlignedLevel([75, 75, 40], 6, 16 / 36)).toEqual({
    copyDims: [78, 78, 40],
    byteLength: 13 * 13 * 40 * 16,
  });
  expect(blockAlignedLevel([150, 75, 80], 4, 8 / 16)).toEqual({
    copyDims: [152, 76, 80],
    byteLength: 38 * 19 * 80 * 8,
  });
  expect(blockAlignedLevel([75, 75, 40], 1, 1)).toEqual({
    copyDims: [75, 75, 40],
    byteLength: 75 * 75 * 40,
  });
});
