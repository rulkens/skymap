import type { CellAssetId } from '../../../@types/cell/CellAssetId';
import type { ParamValues } from '../../../@types/params/ParamValues';

/** The baked cell file the view shows: the cell scene's cell, the chain in the eye while its
 * Cells row is on, or none. */
export function shownCellAsset(values: ParamValues): CellAssetId | null {
  if (values.scene === 'cell') return 'cell';
  return values.cells === true ? 'chain' : null;
}
