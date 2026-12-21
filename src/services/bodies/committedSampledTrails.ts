import type { AssetKey } from '../../@types/loading/AssetKey';
import type { SampledTrail } from '../../@types/rendering/sampledTrailRenderer/SampledTrail';
import type { SampledTracksAsset } from '../../@types/scene/SampledTracksAsset';
import type { AssetSlot } from '../../../packages/shared/src/@types/loading/AssetSlot';
import { SAMPLED_TRACKS_KEY } from './sampledTracksAssetRow';

const NONE: readonly SampledTrail[] = [];

/**
 * The trails the sampled-tracks slot last committed, or none before it has. The array keeps its
 * identity until the next commit, which is what `uploadTrailGeometry` keys its one upload on.
 */
export function committedSampledTrails(
  slots: ReadonlyMap<AssetKey, AssetSlot<unknown, unknown>>,
): readonly SampledTrail[] {
  const committed = slots.get(SAMPLED_TRACKS_KEY)?.committed();
  return committed === null || committed === undefined
    ? NONE
    : (committed.value as SampledTracksAsset).trails;
}
