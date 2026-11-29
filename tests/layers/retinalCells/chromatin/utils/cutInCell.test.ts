/**
 * The cut arrives in the lit frame (the eye's mm) and the chromatin culls tiles by it in the cell's
 * µm: the two half-spaces must hold the same points, or tiles vanish before the cut reaches them.
 */
import { expect, it } from 'vitest';
import { EYE_FROM_CELL } from '../../../../../src/layers/retinalCells/chain/data/eyeFromCell.constant';
import { cutInCell } from '../../../../../src/layers/retinalCells/chromatin/utils/cutInCell';

it('cuts the same cell points the lit-frame plane cuts', () => {
  const plane = [0.6, 0, -0.8, 18.07] as const;
  const cut = cutInCell(plane, EYE_FROM_CELL);
  for (let i = 0; i < 50; i++) {
    const x = [((i * 7) % 11) - 5, ((i * 3) % 13) - 6, ((i * 5) % 9) - 4];
    const p = EYE_FROM_CELL.map((r) => r[0] * x[0]! + r[1] * x[1]! + r[2] * x[2]! + r[3]);
    const lit = plane[0] * p[0]! + plane[1] * p[1]! + plane[2] * p[2]! - plane[3];
    const cell = cut[0] * x[0]! + cut[1] * x[1]! + cut[2] * x[2]! - cut[3];
    expect(cell).toBeCloseTo(lit, 12);
  }
  expect(cutInCell([0, 0, 0, 0], EYE_FROM_CELL)).toEqual([0, 0, 0, 0]);
});
