import type { CONE_MESHES } from '../../src/model/data/coneMeshes.constant';
import type { ModelPartId } from '../model/ModelPartId';

/** The id of a cell mesh: a part tree row that is one mesh, or one of the Cone's five. */
export type CellMeshId = ModelPartId | keyof typeof CONE_MESHES;
