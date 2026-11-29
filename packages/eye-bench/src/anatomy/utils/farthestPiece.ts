import type { CellRoleMesh } from '../../../@types/anatomy/CellRoleMesh';

/** The piece of a part that reaches farthest from the cell file's origin, the ganglion nucleus's
 * centre: of the ganglion's processes that is its axon, which runs far off in the nerve fibre
 * layer while the dendrites stay within ~40 µm. */
export function farthestPiece(part: CellRoleMesh): number {
  const p = part.mesh.positions;
  let best = 0;
  let bestR2 = -1;
  for (let v = 0; v < part.components.ofVertex.length; v++) {
    const r2 = p[3 * v]! ** 2 + p[3 * v + 1]! ** 2 + p[3 * v + 2]! ** 2;
    if (r2 > bestR2) [best, bestR2] = [v, r2];
  }
  return part.components.ofVertex[best]!;
}
