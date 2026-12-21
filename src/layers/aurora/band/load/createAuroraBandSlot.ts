/**
 * createAuroraBandSlot — the baked band as an asset: nothing is fetched. The "load" draws the
 * seed on the CPU and the commit bakes it on the GPU, so the bake runs only once the aurora is
 * shown and near, holds `settled()` until the curtains can be drawn, and its textures are freed
 * when the view leaves Earth. The request is the bake's parameters: when they change the slot
 * bakes again in place, the old band drawing until the new one is whole. `takeBand` receives
 * every new band, and null on release.
 */

import type { AssetSlot } from '../../../../../packages/shared/src/@types/loading/AssetSlot';
import { createAssetSlot } from '../../../../../packages/shared/src/services/loading/AssetSlot';
import type { AuroraBand } from '../@types/AuroraBand';
import type { BandBakeParams } from '../@types/BandBakeParams';
import type { BandBaker } from '../@types/BandBaker';
import type { BandSeed } from '../@types/BandSeed';
import { seedAuroraBand } from '../utils/seedAuroraBand';

export function createAuroraBandSlot(
  bake: BandBaker,
  takeBand: (band: AuroraBand | null) => void,
): AssetSlot<BandSeed, BandBakeParams> {
  return createAssetSlot<BandSeed, BandBakeParams>({
    name: 'aurora-band',
    fetch: async (params) => seedAuroraBand(params),
    commit: async (seed) => takeBand(await bake(seed)),
    onRelease: () => takeBand(null),
  });
}
