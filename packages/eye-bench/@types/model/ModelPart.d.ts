import type { EyeSubLayerId } from '../../../../src/layers/eye/globe/@types/subLayers/EyeSubLayerId';
import type { CellColourId } from '../cell/CellColourId';
import type { CellPart } from '../cell/CellPart';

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
  /** The palette colour whose swatch the row carries; a cell mesh under it without its own is
   * drawn in it (the five cone parts in the Cone's). */
  readonly colour?: CellColourId;
  readonly title?: string;
  /** Its fold starts closed; folds start open otherwise. */
  readonly folded?: true;
  /** The eye renderer's sub-layer it switches. */
  readonly subLayer?: EyeSubLayerId;
  /** How it is drawn where a cell file holds it (`CellAsset.nodes`). */
  readonly cell?: Omit<CellPart, 'id' | 'node' | 'colour'>;
};
