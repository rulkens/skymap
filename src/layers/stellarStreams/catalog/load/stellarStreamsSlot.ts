/** stellarStreamsSlot — the particle bin's slot: commit uploads it, release frees the GPU buffer. */

import type { AssetSlot } from '../../../../../packages/shared/src/@types/loading/AssetSlot';
import type { StellarStreamsPayload } from '../@types/StellarStreamsPayload';
import type { StellarStreamsRenderer } from '../../streaks/@types/StellarStreamsRenderer';
import { createAssetSlot } from '../../../../../packages/shared/src/services/loading/AssetSlot';
import { stellarStreamsFetcher } from './stellarStreamsFetcher';
import { clearStellarStreams } from '../../streaks/render/jobs/clearStellarStreams';
import { uploadStellarStreams } from '../../streaks/render/jobs/uploadStellarStreams';

export function createStellarStreamsSlot(
  renderer: StellarStreamsRenderer,
  metaLength: () => number | null,
): AssetSlot<StellarStreamsPayload, void> {
  return createAssetSlot({
    name: 'stellarStreams',
    fetch: stellarStreamsFetcher(metaLength),
    commit: (payload) => uploadStellarStreams(renderer, payload),
    onRelease: () => void clearStellarStreams(renderer),
  });
}
