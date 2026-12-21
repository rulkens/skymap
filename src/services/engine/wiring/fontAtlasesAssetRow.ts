import type { EngineAssetHandles } from '../../../@types/engine/handles/EngineAssetHandles';
import type { AssetWiringRow } from '../../../@types/loading/AssetWiringRow';

/**
 * Core's asset row for the MSDF font atlases. Always demanded and ranked first of all: text is
 * seen at first paint. Nothing commits: the label paths read the slot each frame.
 */
export function fontAtlasesAssetRow(
  assets: Pick<EngineAssetHandles, 'fontAtlases'>,
): AssetWiringRow {
  return {
    key: 'font-atlases',
    slot: assets.fontAtlases,
    req: () => undefined,
    demand: 'always',
    priority: -2,
  };
}
