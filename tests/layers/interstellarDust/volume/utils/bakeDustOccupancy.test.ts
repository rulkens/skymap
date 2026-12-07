/** bakeDustOccupancy — the march may skip an empty brick only where no dust beside it filters in. */

import { describe, expect, it } from 'vitest';

import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import { bakeDustOccupancy } from '../../../../../src/layers/interstellarDust/volume/utils/bakeDustOccupancy';
import { brickId } from '../../../../../src/utils/volume/brickId';

const grid: Vec3 = [3, 3, 3];
const dusty = brickId([2, 1, 0], grid);
const codes = bakeDustOccupancy((brick) => brick !== dusty, grid);
const codeAt = (coords: Vec3) => codes[brickId(coords, grid)];

describe('bakeDustOccupancy', () => {
  it('marks a brick that holds dust as not empty', () => {
    expect(codeAt([2, 1, 0])).toBe(0);
  });

  // Bit 0 empty; then a bit per face, low then high, x then y then z.
  it.each([
    ['across +x, a face neighbour', [1, 1, 0], 0b101],
    ['across -y, a face neighbour', [2, 2, 0], 0b1001],
    ['across -z, a face neighbour', [2, 1, 1], 0b100001],
    ['across +x and -z, an edge neighbour', [1, 1, 1], 0b100101],
    ['across +x and -y, an edge neighbour', [1, 2, 0], 0b1101],
    ['across +x, -y and -z, a corner neighbour', [1, 2, 1], 0b101101],
    ['nowhere: no dust beside it', [0, 0, 0], 0b1],
  ] as const)('an empty brick shrinks the faces with dust beyond, %s', (_label, coords, code) => {
    expect(codeAt([...coords])).toBe(code);
  });
});
