import type { ModelPartId } from '../model/ModelPartId';
import type { CellRoleMesh } from './CellRoleMesh';

/** A loaded cell file's mesh for a part tree row, null where the file has none. */
export type CellMeshOf = (part: ModelPartId) => CellRoleMesh | null;
