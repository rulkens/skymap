import type { CellAsset } from '../../../@types/cell/CellAsset';
import type { CellAssetId } from '../../../@types/cell/CellAssetId';
import { cellPartsOf } from '../utils/cellPartsOf';
import { CHAIN_PATH_UM } from './chainPathUm.constant';
import { EYE_FROM_CELL } from './eyeFromCell.constant';

/** CELL_ASSETS — the baked cell files: the cell scene's ganglion cell in its own µm, and the
 * chain the eye scene's Cells row draws at its place in the eye. Each names the GLB node of each
 * part tree row it holds (bakeGanglionCell.py, bakeGanglionChain.py), in draw order. HFseg1 has no
 * data licence, so both stay in `public/data/eye/` (git-ignored) and a fresh clone shows the note. */
export const CELL_ASSETS: Readonly<Record<CellAssetId, CellAsset>> = {
  cell: {
    path: 'eye/cells/ganglion-cell.glb',
    parts: cellPartsOf({
      membrane: 'membrane',
      dendrites: 'dendrites',
      envelope: 'nucleus',
      nucleolus: 'nucleolus',
      mitochondria: 'mitochondria',
      denseBodies: 'denseBodies',
    }),
    placement: null,
    bakeScript: 'packages/eye-bench/scripts/bakeGanglionCell.py',
  },
  chain: {
    path: 'eye/cells/ganglion-chain.glb',
    parts: cellPartsOf({
      membrane: 'ganglionMembrane',
      dendrites: 'ganglionDendrites',
      envelope: 'ganglionNucleus',
      nucleolus: 'ganglionNucleolus',
      mitochondria: 'ganglionMitochondria',
      denseBodies: 'ganglionDenseBodies',
      bipolar: 'bipolarCell',
      pedicle: 'conePedicle',
      coneFibre: 'coneFibre',
      coneBody: 'coneSoma',
      innerSegment: 'coneInnerSegment',
      outerSegment: 'coneOuterSegment',
    }),
    placement: EYE_FROM_CELL,
    windowPathUm: CHAIN_PATH_UM,
    synapsesPath: 'eye/cells/ganglion-chain.json',
    bakeScript: 'packages/eye-bench/scripts/bakeGanglionChain.py',
  },
};
