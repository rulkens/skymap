/** createCosmicWebDensitySlot — one density row's asset slot, construction-pure. */

import { createAssetSlot } from '../../../../../packages/shared/src/services/loading/AssetSlot';
import { COSMIC_WEB_DENSITY_SOURCE_ROWS } from '../../sources/cosmicWebDensitySourceRows';
import type { AssetSlot } from '../../../../../packages/shared/src/@types/loading/AssetSlot';
import type { GpuVolume } from '../../../../@types/rendering/GpuVolume';
import type { CosmicWebDensityReq } from '../@types/CosmicWebDensityReq';
import type { CosmicWebDensitySlotDeps } from '../../@types/CosmicWebDensitySlotDeps';

export function createCosmicWebDensitySlot(
  entry: (typeof COSMIC_WEB_DENSITY_SOURCE_ROWS)[number],
  { fetch }: CosmicWebDensitySlotDeps,
): AssetSlot<GpuVolume, CosmicWebDensityReq> {
  const id = entry.id;
  let held: GpuVolume | null = null;
  return createAssetSlot<GpuVolume, CosmicWebDensityReq>({
    name: id,
    fetch,
    // The march reads `current()`; the volume it replaces is freed in the same microtask run that
    // publishes the new one, so no frame draws a destroyed texture.
    commit: async (volume) => {
      held?.texture.destroy();
      held = volume;
    },
    onRelease: () => {
      held?.texture.destroy();
      held = null;
    },
    // A volume that never committed (superseded in flight).
    dispose: (volume) => volume.texture.destroy(),
  });
}
