import type { CellAssetId } from '../../../../../src/layers/retinalCells/chain/@types/CellAssetId';
import type { ParamValues } from '../../../@types/params/ParamValues';
import { isModelPartDrawn } from '../../model/utils/isModelPartDrawn';

/** The baked cell file the view shows: the chain in the eye while its Cells row is drawn, or none. */
export function shownCellAsset(values: ParamValues): CellAssetId | null {
  return isModelPartDrawn(values, 'cells') ? 'chain' : null;
}
