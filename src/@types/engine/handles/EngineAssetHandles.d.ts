import type { AssetWiringRow } from '../../loading/AssetWiringRow';
import type { EnvBrdfTable } from '../../rendering/EnvBrdfTable';
import type { SampledTracksAsset } from '../../scene/SampledTracksAsset';
import type { LoadedFontAtlases } from '../../rendering/LoadedFontAtlases';

/** Core's own asset rows, each with its slot inside; `createLayers` composes them ahead of the Layers'. */
export type EngineAssetHandles = {
  /**
   * The MSDF font atlases (`fontAtlasesAssetRow`). Boot does not wait for it: the label paths
   * read `slot.current()` and lay out nothing while it is null.
   */
  fontAtlases: AssetWiringRow<LoadedFontAtlases, void>;
  /** The environment BRDF table (`envBrdfAssetRow`), committed into core's one mesh renderer. */
  envBrdf: AssetWiringRow<EnvBrdfTable, void>;
  /** The sampled bodies' tracks and trails (`sampledTracksAssetRow`). */
  sampledTracks: AssetWiringRow<SampledTracksAsset, void>;
};
