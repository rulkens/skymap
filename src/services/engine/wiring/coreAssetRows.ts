import type { EngineState } from '../../../@types/engine/state/EngineState';
import type { AssetWiringRow } from '../../../@types/loading/AssetWiringRow';
import { envBrdfAssetRow } from './envBrdfAssetRow';
import { fontAtlasesAssetRow } from './fontAtlasesAssetRow';

/** Core's own asset rows, composed ahead of the Layers' in `createLayers`. */
export function coreAssetRows(
  state: Pick<EngineState, 'gpu' | 'subsystems'>,
): readonly AssetWiringRow[] {
  return [fontAtlasesAssetRow(state.subsystems), envBrdfAssetRow(state.gpu)];
}
