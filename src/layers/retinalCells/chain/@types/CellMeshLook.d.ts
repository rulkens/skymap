import type { CellPart } from './CellPart';

/** How one cell mesh is drawn (`CELL_MESH_LOOKS`), whichever file holds it. */
export type CellMeshLook = Omit<CellPart, 'id' | 'node'>;
