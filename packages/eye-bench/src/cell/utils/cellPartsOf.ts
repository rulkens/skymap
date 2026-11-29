import type { CellMeshId } from '../../../@types/cell/CellMeshId';
import type { CellPart } from '../../../@types/cell/CellPart';
import { CELL_MESH_LOOKS } from '../data/cellMeshLooks.constant';

/** A cell file's parts for its renderer, from which GLB node holds which mesh, in the file's
 * order: each mesh with its look. */
export function cellPartsOf(nodes: Readonly<Partial<Record<CellMeshId, string>>>): CellPart[] {
  return Object.entries(nodes).map(([id, node]) => ({
    id,
    node: node!,
    ...CELL_MESH_LOOKS[id as CellMeshId],
  }));
}
