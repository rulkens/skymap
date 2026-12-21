/** stellarStreamsMetaSlot — the meta sidecar's slot: commit builds the pick ribbons, release frees them. */

import type { AssetSlot } from '../../../../../packages/shared/src/@types/loading/AssetSlot';
import type { StellarStreamMeta } from '../@types/StellarStreamMeta';
import type { StellarStreamsRibbonPickRenderer } from '../../streaks/@types/StellarStreamsRibbonPickRenderer';
import { createAssetSlot } from '../../../../../packages/shared/src/services/loading/AssetSlot';
import { stellarStreamsMetaFetcher } from './stellarStreamsMetaFetcher';
import { clearStellarStreamRibbons } from '../../streaks/render/jobs/clearStellarStreamRibbons';
import { uploadStellarStreamRibbons } from '../../streaks/render/jobs/uploadStellarStreamRibbons';

export function createStellarStreamsMetaSlot(
  ribbonPick: StellarStreamsRibbonPickRenderer,
  binStreamCount: () => number | null,
): AssetSlot<readonly StellarStreamMeta[], void> {
  return createAssetSlot({
    name: 'stellarStreamsMeta',
    fetch: stellarStreamsMetaFetcher(binStreamCount),
    commit: (meta) => uploadStellarStreamRibbons(ribbonPick, meta),
    onRelease: () => void clearStellarStreamRibbons(ribbonPick),
  });
}
