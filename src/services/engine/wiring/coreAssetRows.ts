import type { EngineGpuHandles } from '../../../@types/engine/handles/EngineGpuHandles';
import type { AssetWiringRow } from '../../../@types/loading/AssetWiringRow';
import { envBrdfAssetRow } from './envBrdfAssetRow';

/** Core's own asset rows, composed ahead of the Layers' in `createLayers`. */
export function coreAssetRows(
  gpu: Pick<EngineGpuHandles, 'meshBodyRenderer'>,
): readonly AssetWiringRow[] {
  return [envBrdfAssetRow(gpu)];
}
