import type { CELL_MESH_LOOKS } from '../../src/cell/data/cellMeshLooks.constant';

/** The id of a cell mesh, as literals: the key its look, its geometry and its draw flag share. */
export type CellMeshId = keyof typeof CELL_MESH_LOOKS;
