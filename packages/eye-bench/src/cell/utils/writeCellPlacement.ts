import type { AffineRows } from '../../../@types/cell/AffineRows';
import { EYE_FROM_CELL_FLOATS, NORMAL_FROM_CELL_FLOATS } from '../data/cellUniforms.constants';
import { affineColumnMajor } from './affineColumnMajor';

const IDENTITY: AffineRows = [
  [1, 0, 0, 0],
  [0, 1, 0, 0],
  [0, 0, 1, 0],
];

/** Fills the fixed half of the placement struct: the map into the lit frame (the identity for
 * none) and, for the normals, its rotation, the map over its own scale (rigid: a cell is never
 * stretched), so the identity stays exact. The per-draw `clipFromCell` is the caller's. */
export function writeCellPlacement(out: Float32Array, placement: AffineRows | null): void {
  const m = affineColumnMajor(placement ?? IDENTITY);
  const scale = Math.hypot(m[0]!, m[1]!, m[2]!);
  out.set(m, EYE_FROM_CELL_FLOATS);
  // A uniform mat3x3's columns sit four floats apart.
  for (let col = 0; col < 3; col++) {
    const column = m.slice(4 * col, 4 * col + 3).map((value) => value / scale);
    out.set(column, NORMAL_FROM_CELL_FLOATS + 4 * col);
  }
}
