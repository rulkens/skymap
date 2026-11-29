import type { ModelPartId } from '../../../@types/model/ModelPartId';
import { MODEL_PARTS } from '../data/modelParts.constant';

const BY_MESH = new Map<string, ModelPartId>(
  MODEL_PARTS.flatMap((part) =>
    'meshes' in part ? part.meshes.map((mesh): [string, ModelPartId] => [mesh, part.id]) : [],
  ),
);

/** The part tree's row that switches the cell mesh `meshId` (its `meshes`). */
export function modelPartOfMesh(meshId: string): ModelPartId {
  const id = BY_MESH.get(meshId);
  if (id === undefined) throw new Error(`modelPartOfMesh: no row switches '${meshId}'`);
  return id;
}
