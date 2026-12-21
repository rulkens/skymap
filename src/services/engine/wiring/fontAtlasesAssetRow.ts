import type { AssetWiringRow } from '../../../@types/loading/AssetWiringRow';
import type { LoadedFontAtlases } from '../../../@types/rendering/LoadedFontAtlases';
import { createAssetSlot } from '../../../../packages/shared/src/services/loading/AssetSlot';
import { fontAtlasesFetcher } from '../../loading/fetchers/fontAtlasesFetcher';

/**
 * Core's asset row for the MSDF font atlases. Always demanded and ranked first of all: text is
 * seen at first paint. Nothing commits: the label paths read the slot each frame.
 */
export function fontAtlasesAssetRow(): AssetWiringRow<LoadedFontAtlases, void> {
  return {
    key: 'font-atlases',
    slot: createAssetSlot<LoadedFontAtlases, void>({
      name: 'font-atlases',
      fetch: fontAtlasesFetcher,
    }),
    req: () => undefined,
    demand: 'always',
    priority: -2,
  };
}
