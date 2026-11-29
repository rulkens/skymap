import type { Vec4 } from '../../../../../packages/shared/src/@types/math/Vec4';
import type { AffineRows } from '../../chain/@types/AffineRows';

/** The cut `n·p > w` of the lit frame as the same half-space of the cell's µm, under
 * `p = eyeFromCell(x)` (null: the frames are one): `(Aᵀn)·x > w − n·t`. All zero stays all zero. */
export function cutInCell(
  plane: readonly [number, number, number, number],
  eyeFromCell: AffineRows | null,
): Vec4 {
  if (eyeFromCell === null) return [plane[0], plane[1], plane[2], plane[3]];
  const [n0, n1, n2, w] = plane;
  const [r0, r1, r2] = eyeFromCell;
  return [
    n0 * r0[0] + n1 * r1[0] + n2 * r2[0],
    n0 * r0[1] + n1 * r1[1] + n2 * r2[1],
    n0 * r0[2] + n1 * r1[2] + n2 * r2[2],
    w - (n0 * r0[3] + n1 * r1[3] + n2 * r2[3]),
  ];
}
