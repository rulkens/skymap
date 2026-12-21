import type { AssetSlot } from '../../../../packages/shared/src/@types/loading/AssetSlot';
import type { LoadedFontAtlases } from '../../rendering/LoadedFontAtlases';

/** The slots of core's own asset rows (`coreAssetRows`), one field per row. */
export type EngineAssetHandles = {
  /**
   * The MSDF font atlases, loaded through core's asset row (`fontAtlasesAssetRow`). Boot does
   * not wait for it: the label paths read `current()` and lay out nothing while it is null.
   */
  fontAtlases: AssetSlot<LoadedFontAtlases, void>;
};
