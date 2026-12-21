import type { EngineState } from '../../../@types/engine/state/EngineState';
import type { AssetWiringRow } from '../../../@types/loading/AssetWiringRow';
import { sampledTracksAssetRow } from '../../bodies/sampledTracksAssetRow';
import { envBrdfAssetRow } from './envBrdfAssetRow';

/** Core's own asset rows, composed ahead of the Layers' in `createLayers`. */
export function coreAssetRows(state: Pick<EngineState, 'gpu'>): readonly AssetWiringRow[] {
  return [envBrdfAssetRow(state.gpu), sampledTracksAssetRow(state.gpu)];
}
