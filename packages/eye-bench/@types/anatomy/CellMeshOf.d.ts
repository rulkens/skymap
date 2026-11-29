import type { CellMeshId } from '../cell/CellMeshId';
import type { CellRoleMesh } from './CellRoleMesh';

/** A loaded cell file's mesh for a mesh, null where the file has none. */
export type CellMeshOf = (part: CellMeshId) => CellRoleMesh | null;
