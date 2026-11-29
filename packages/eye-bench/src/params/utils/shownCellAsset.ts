import type { CellAssetId } from '../../../../../src/layers/retinalCells/chain/@types/CellAssetId';
import type { ParamValues } from '../../../@types/params/ParamValues';
import { isModelPartDrawn } from '../../model/utils/isModelPartDrawn';

/** The baked cell file the view shows: the cell scene's cell, the chain in the eye while its
 * Cells row is drawn, or none. */
export function shownCellAsset(values: ParamValues): CellAssetId | null {
  if (values.scene === 'cell') return 'cell';
  return isModelPartDrawn(values, 'cells') ? 'chain' : null;
}
