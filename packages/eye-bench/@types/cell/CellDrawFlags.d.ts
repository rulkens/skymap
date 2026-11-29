import type { EyeDrawFlags } from '../../../../src/layers/eye/globe/@types/subLayers/EyeDrawFlags';
import type { CellPartId } from './CellPartId';

/** What one cell draw shows: the Model toggles, and the cut (all zero for none) in µm. */
export type CellDrawFlags = {
  readonly parts: Readonly<Record<CellPartId, boolean>>;
  readonly clipPlane: NonNullable<EyeDrawFlags['clipPlane']>;
};
