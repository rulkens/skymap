/** createCosmicWebDensitySlot — one density row's asset slot, construction-pure. */

import { createAssetSlot } from '../../../../../packages/shared/src/services/loading/AssetSlot';
import { COSMIC_WEB_DENSITY_SOURCE_ROWS } from '../../sources/cosmicWebDensitySourceRows';
import type { AssetSlot } from '../../../../../packages/shared/src/@types/loading/AssetSlot';
import type { GpuVolume } from '../../../../@types/rendering/GpuVolume';
import type { CosmicWebDensityReq } from '../@types/CosmicWebDensityReq';
import { uploadVolumeField } from '../../../../services/gpu/renderers/volumeField/utils/uploadVolumeField';
import { unloadVolumeField } from '../../../../services/gpu/renderers/volumeField/utils/unloadVolumeField';
import type { CosmicWebDensitySlotDeps } from '../../@types/CosmicWebDensitySlotDeps';

export function createCosmicWebDensitySlot(
  entry: (typeof COSMIC_WEB_DENSITY_SOURCE_ROWS)[number],
  { renderer, fetch }: CosmicWebDensitySlotDeps,
): AssetSlot<GpuVolume, CosmicWebDensityReq> {
  const id = entry.id;
  return createAssetSlot<GpuVolume, CosmicWebDensityReq>({
    name: id,
    fetch,
    commit: async (volume) => uploadVolumeField(renderer, id, volume, entry),
    onRelease: () => unloadVolumeField(renderer, id),
    dispose: (volume) => volume.texture.destroy(),
  });
}
