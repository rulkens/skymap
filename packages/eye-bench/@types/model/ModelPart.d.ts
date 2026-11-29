import type { EyeSubLayerId } from '../../../../src/layers/eye/globe/@types/subLayers/EyeSubLayerId';
import type { CellColourId } from '../../../../src/layers/retinalCells/chain/@types/CellColourId';
import type { CellMeshId } from '../../../../src/layers/retinalCells/chain/@types/CellMeshId';

/** One row of the Model part tree (`MODEL_PARTS`): a toggle in the panel and the link, and what it
 * draws. A part is drawn while it and every row above it, up to the scene's root, are on. */
export type ModelPart = {
  /** Its toggle's parameter id. */
  readonly id: string;
  readonly label: string;
  /** The row it sits under; absent at the top of the eye's tree. */
  readonly parent?: string;
  readonly urlKey: string;
  readonly default: boolean;
  /** The palette colour whose swatch the row carries: its meshes' (modelParts.test.ts). */
  readonly colour?: CellColourId;
  readonly title?: string;
  /** Its fold starts closed; folds start open otherwise. */
  readonly folded?: true;
  /** The eye renderer's sub-layer it switches. */
  readonly subLayer?: EyeSubLayerId;
  /** The cell meshes it switches (`CELL_MESH_LOOKS`), in whichever cell file holds them. */
  readonly meshes?: readonly CellMeshId[];
};
