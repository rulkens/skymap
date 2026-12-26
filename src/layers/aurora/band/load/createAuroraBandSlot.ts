import type { AssetSlot } from '../../../../../packages/shared/src/@types/loading/AssetSlot';
import { createAssetSlot } from '../../../../../packages/shared/src/services/loading/AssetSlot';
import type { AuroraBand } from '../@types/AuroraBand';
import type { BandBakeParams } from '../@types/BandBakeParams';
import type { BandHolder } from '../@types/BandHolder';
import type { BandSeed } from '../@types/BandSeed';
import { destroyAuroraBand } from '../utils/destroyAuroraBand';
import { seedAuroraBand } from '../utils/seedAuroraBand';

/**
 * The baked band as an asset: nothing is fetched. The "load" draws the seed on the CPU and the
 * commit bakes it on the GPU, so the bake runs only once the aurora is shown and near, holds
 * `settled()` until the curtains can be drawn, and its textures are freed when the view leaves
 * Earth. The request is the bake's parameters: when they change the slot bakes again in place,
 * the old band drawing until the new one is whole. The bake is the commit and not the load
 * because commits run one after another: two bakes never share the GPU. `held` gets every new
 * band, and null on release. A newer request or a release aborts the bake in flight.
 */
export function createAuroraBandSlot(
  bake: (seed: BandSeed, signal: AbortSignal) => Promise<AuroraBand>,
  held: BandHolder,
): AssetSlot<BandSeed, BandBakeParams> {
  const free = (): void => {
    if (held.current !== null) destroyAuroraBand(held.current);
    held.current = null;
  };
  return createAssetSlot<BandSeed, BandBakeParams>({
    name: 'aurora-band',
    fetch: async (params) => seedAuroraBand(params),
    commit: async (seed, signal) => {
      const band = await bake(seed, signal);
      free();
      held.current = band;
    },
    onRelease: free,
  });
}
