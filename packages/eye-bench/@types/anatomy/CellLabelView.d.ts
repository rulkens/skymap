import type { CellAssetId } from '../../../../src/layers/retinalCells/chain/@types/CellAssetId';
import type { CellDrawFlags } from '../../../../src/layers/retinalCells/chain/@types/CellDrawFlags';

/** A cell file as this frame draws it, for its labels: the same clip matrix and flags its renderer takes. */
export type CellLabelView = {
  readonly asset: CellAssetId;
  /** The file's µm to clip space, as the cell renderer draws with (`cellClipFromEye` in the eye). */
  readonly clipFromCell: Float32Array;
  readonly flags: CellDrawFlags;
};
