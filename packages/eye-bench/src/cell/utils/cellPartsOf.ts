import type { CellColourId } from '../../../@types/cell/CellColourId';
import type { CellMeshId } from '../../../@types/cell/CellMeshId';
import type { CellPart } from '../../../@types/cell/CellPart';
import type { ModelPartId } from '../../../@types/model/ModelPartId';
import { CONE_MESHES } from '../../model/data/coneMeshes.constant';
import { modelPartOf } from '../../model/utils/modelPartOf';

/** A cell file's parts for its renderer, from which GLB node holds which mesh, in the file's
 * order: each mesh's look, in its row's colour or its nearest ancestor's, and drawn with its row. */
export function cellPartsOf(nodes: Readonly<Partial<Record<CellMeshId, string>>>): CellPart[] {
  return Object.entries(nodes).map(([id, node]) => {
    const coneLook = CONE_MESHES[id as keyof typeof CONE_MESHES];
    const row = coneLook === undefined ? (id as ModelPartId) : 'cone';
    const part = modelPartOf(row);
    const look = coneLook ?? part.cell;
    if (look === undefined) throw new Error(`cellPartsOf: '${id}' is not a cell part`);
    let colour: CellColourId | undefined = part.colour;
    for (let at = part.parent; colour === undefined && at !== undefined; ) {
      const above = modelPartOf(at as ModelPartId);
      [colour, at] = [above.colour, above.parent];
    }
    if (colour === undefined) throw new Error(`cellPartsOf: '${id}' has no colour`);
    return { id, row, node: node!, colour, ...look };
  });
}
