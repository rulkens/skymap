import type { CellRoleMesh } from '../../../@types/anatomy/CellRoleMesh';

/** The vertices of one piece of a part (`MeshComponents`), or of all of it when `piece` is null. */
export function pieceVertices(part: CellRoleMesh, piece: number | null): Uint32Array {
  const { ofVertex } = part.components;
  if (piece === null) return Uint32Array.from(ofVertex, (_, v) => v);
  const out: number[] = [];
  for (let v = 0; v < ofVertex.length; v++) if (ofVertex[v] === piece) out.push(v);
  return Uint32Array.from(out);
}
