import type { CellColourId } from './CellColourId';
import type { CellSurface } from './CellSurface';
import type { CellTone } from './CellTone';

/** One part of a baked cell file as its renderer draws it (`cellPartsOf`): its part tree row, its
 * GLB node and its look. */
export type CellPart = {
  /** The mesh's id, which keys its draw flag and its geometry. */
  readonly id: string;
  /** The part tree row (`MODEL_PARTS`) that switches it: its own id, or the Cone's for a cone mesh. */
  readonly row: string;
  /** The node the bake script writes it under; a part whose node is missing is not drawn. */
  readonly node: string;
  /** The palette colour it is drawn in (`CELL_COLOURS`). */
  readonly colour: CellColourId;
  /** Opaque soft tissue, or the translucent wet film drawn after it. */
  readonly look: 'tissue' | 'film';
  /** Built from textbook sizes where the EM data holds nothing (the cone past its foot); absent
   * for a part traced from the data. */
  readonly modelled?: true;
  /** Its role for the chromatin (`createChromatinRenderer`): the envelope it fills, which turns
   * into a film over a chromatin-coloured inner wall while Chromatin is on, or a body it keeps out
   * of (the nucleolus). */
  readonly chromatin?: 'envelope' | 'excluded';
  /** How its colour varies over the part; absent, it is the swatch's colour throughout. */
  readonly tone?: CellTone;
  /** Its measured surface structure, drawn as relief; absent, the mesh's own surface. */
  readonly surface?: CellSurface;
  /** It carries annotated synapses (its asset's `synapsesPath`), drawn as soft patches. */
  readonly synapses?: true;
};
