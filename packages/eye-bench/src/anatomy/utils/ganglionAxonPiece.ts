import type { CellRoleMesh } from '../../../@types/anatomy/CellRoleMesh';

/** Of the ganglion cell's processes, its axon: the piece reaching farthest toward the vitreous, +y
 * in the cell file (EYE_FROM_CELL), on its way to the nerve fibre layer; the dendritic tree runs the
 * other way into the inner plexiform layer. Reach from the nucleus does not tell them apart: candidate
 * A's tree descends 71 µm, its axon only 26 µm up. The bake reads the axon the same way
 * (`surfaceCells.py`, `writePlacement.py`). */
export function ganglionAxonPiece(part: CellRoleMesh): number {
  const p = part.mesh.positions;
  let best = 0;
  for (let v = 1; v < part.components.ofVertex.length; v++) {
    if (p[3 * v + 1]! > p[3 * best + 1]!) best = v;
  }
  return part.components.ofVertex[best]!;
}
