import type { EyeDrawFlags } from '../../../../src/layers/eye/globe/@types/subLayers/EyeDrawFlags';

/** What one cell draw shows: its file's Model toggles by part id (a part not named is not drawn),
 * and the cut (all zero for none) in the frame the renderer lights in. */
export type CellDrawFlags = {
  readonly parts: Readonly<Record<string, boolean>>;
  readonly clipPlane: NonNullable<EyeDrawFlags['clipPlane']>;
};
