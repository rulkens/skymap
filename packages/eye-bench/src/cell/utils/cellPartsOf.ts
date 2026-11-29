import type { CellColourId } from '../../../@types/cell/CellColourId';
import type { CellPart } from '../../../@types/cell/CellPart';
import type { ModelPartId } from '../../../@types/model/ModelPartId';
import { modelPartOf } from '../../model/utils/modelPartOf';

/** A cell file's parts for its renderer, from which GLB node holds which part tree row, in the
 * file's order: each row's look, in its colour or its nearest ancestor's. */
export function cellPartsOf(nodes: Readonly<Partial<Record<ModelPartId, string>>>): CellPart[] {
  return Object.entries(nodes).map(([id, node]) => {
    const part = modelPartOf(id as ModelPartId);
    if (part.cell === undefined) throw new Error(`cellPartsOf: '${id}' is not a cell part`);
    let colour: CellColourId | undefined = part.colour;
    for (let at = part.parent; colour === undefined && at !== undefined; ) {
      const above = modelPartOf(at as ModelPartId);
      [colour, at] = [above.colour, above.parent];
    }
    if (colour === undefined) throw new Error(`cellPartsOf: '${id}' has no colour`);
    return { id, node: node!, colour, ...part.cell };
  });
}
