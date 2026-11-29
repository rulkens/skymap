import type { CellLabelRole } from './CellLabelRole';
import type { CellRoleMesh } from './CellRoleMesh';

/** A loaded cell file's mesh for a part the label table names, null where the file has none. */
export type CellMeshOf = (role: CellLabelRole) => CellRoleMesh | null;
