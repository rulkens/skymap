/**
 * The cell's vertex stage reads `CellPlacement` (retinalCells/cell/io.wesl) while `writeCellPlacement`
 * and the renderer pack it by float offset: a field moved in the shader would place the cell from
 * garbage. And the cell scene's placement is the identity, so its picture is the old one bit for bit.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { weslStructLayout } from '../../../../helpers/wesl/weslStructLayout';
import {
  CELL_PLACEMENT_BYTES,
  CLIP_FROM_CELL_FLOATS,
  EYE_FROM_CELL_FLOATS,
  NORMAL_FROM_CELL_FLOATS,
} from '../../../../../src/layers/retinalCells/chain/data/cellUniforms.constants';
import { EYE_FROM_CELL } from '../../../../../src/layers/retinalCells/chain/data/eyeFromCell.constant';
import { writeCellPlacement } from '../../../../../src/layers/retinalCells/chain/utils/writeCellPlacement';

const io = readFileSync(
  join(process.cwd(), 'src/services/gpu/shaders/retinalCells/cell/io.wesl'),
  'utf-8',
);

it('packs the fields where the struct declares them', () => {
  const struct = weslStructLayout(io, 'CellPlacement', 'uniform');
  expect(struct.size).toBe(CELL_PLACEMENT_BYTES);
  expect(Object.fromEntries(struct.fields.map(({ name, offset }) => [name, offset / 4]))).toEqual({
    clipFromCell: CLIP_FROM_CELL_FLOATS,
    eyeFromCell: EYE_FROM_CELL_FLOATS,
    normalFromCell: NORMAL_FROM_CELL_FLOATS,
  });
});

it('writes the identity exactly for a cell drawn in its own frame', () => {
  const out = new Float32Array(CELL_PLACEMENT_BYTES / 4);
  writeCellPlacement(out, null);
  const eye = Array.from(out.subarray(EYE_FROM_CELL_FLOATS, EYE_FROM_CELL_FLOATS + 16));
  expect(eye).toEqual([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  const normal = Array.from(out.subarray(NORMAL_FROM_CELL_FLOATS, NORMAL_FROM_CELL_FLOATS + 12));
  expect(normal).toEqual([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]);
});

it('places the chain in mm and turns its normals by a unit rotation', () => {
  const out = new Float32Array(CELL_PLACEMENT_BYTES / 4);
  writeCellPlacement(out, EYE_FROM_CELL);
  // The nucleus centre (the cell origin) lands at the matrix's translation, mm.
  expect(Array.from(out.subarray(EYE_FROM_CELL_FLOATS + 12, EYE_FROM_CELL_FLOATS + 15))).toEqual(
    EYE_FROM_CELL.map((row) => Math.fround(row[3])),
  );
  for (let col = 0; col < 3; col++) {
    const at = NORMAL_FROM_CELL_FLOATS + 4 * col;
    expect(Math.hypot(...out.subarray(at, at + 3))).toBeCloseTo(1, 5);
  }
});
