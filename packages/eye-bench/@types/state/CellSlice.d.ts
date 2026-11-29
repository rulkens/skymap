import type { CellAssetId } from '../../../../src/layers/retinalCells/chain/@types/CellAssetId';
import type { CellAssetState } from './CellAssetState';

/** Each baked cell file's state (`CELL_ASSETS`). */
export type CellSlice = Readonly<Record<CellAssetId, CellAssetState>>;
