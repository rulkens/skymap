/** filamentSlot — factory for the cosmic-web skeleton's asset slot (its format is segments, not points). */

import { createAssetSlot } from '../../../../../packages/shared/src/services/loading/AssetSlot';
import { filamentFetcher } from './filamentFetcher';
import type { AssetSlot } from '../../../../../packages/shared/src/@types/loading/AssetSlot';
import type { FilamentReq } from '../@types/FilamentReq';
import type { FilamentCloud } from '../../@types/FilamentCloud';
import type { FilamentRenderer } from '../@types/FilamentRenderer';
import { clearFilaments } from '../render/jobs/clearFilaments';
import { uploadFilaments } from '../render/jobs/uploadFilaments';

export function createFilamentSlot(
  renderer: FilamentRenderer,
): AssetSlot<FilamentCloud, FilamentReq> {
  return createAssetSlot({
    name: 'filaments',
    fetch: filamentFetcher,
    commit: (cloud) => uploadFilaments(renderer, cloud),
    onRelease: () => void clearFilaments(renderer),
  });
}
