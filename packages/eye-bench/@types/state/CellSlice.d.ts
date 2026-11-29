import type { CellAssetId } from '../cell/CellAssetId';
import type { CellAssetState } from './CellAssetState';

/** Each baked cell file's state (`CELL_ASSETS`). */
export type CellSlice = Readonly<Record<CellAssetId, CellAssetState>>;
