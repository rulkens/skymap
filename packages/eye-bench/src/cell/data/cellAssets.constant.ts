import type { CellAsset } from '../../../@types/cell/CellAsset';
import type { CellAssetId } from '../../../@types/cell/CellAssetId';
import { CELL_PARTS } from './cellParts.constant';
import { CHAIN_PARTS } from './chainParts.constant';
import { EYE_FROM_CELL } from './eyeFromCell.constant';

/** CELL_ASSETS — the baked cell files: the cell scene's ganglion cell in its own µm, and the
 * chain the eye scene's Cells row draws at its place in the eye. HFseg1 has no data licence, so
 * both stay in `public/data/eye/` (git-ignored) and a fresh clone shows the missing note. */
export const CELL_ASSETS: Readonly<Record<CellAssetId, CellAsset>> = {
  cell: {
    path: 'eye/cells/ganglion-cell.glb',
    parts: CELL_PARTS,
    placement: null,
    bakeScript: 'packages/eye-bench/scripts/bakeGanglionCell.py',
  },
  chain: {
    path: 'eye/cells/ganglion-chain.glb',
    parts: CHAIN_PARTS,
    placement: EYE_FROM_CELL,
    synapsesPath: 'eye/cells/ganglion-chain.json',
    bakeScript: 'packages/eye-bench/scripts/bakeGanglionChain.py',
  },
};
