import type { AssetSlot } from '../../../../../packages/shared/src/@types/loading/AssetSlot';
import type { DustVolume } from '../@types/DustVolume';
import type { VolumePyramidRequest } from '../../../../@types/data/volume/VolumePyramidRequest';
import { createAssetSlot } from '../../../../../packages/shared/src/services/loading/AssetSlot';
import { loadVolumePyramid } from '../../../../services/loading/volume/loadVolumePyramid';
import { fetchVolumePyramidSidecar } from '../../../../services/loading/volume/fetchVolumePyramidSidecar';
import { fetchDustOccupancy } from './fetchDustOccupancy';
import { uploadDustOccupancy } from '../../../../services/loading/volume/uploadDustOccupancy';
import { EDENHOFER_DUST_ENTRY } from '../../sources/edenhofer-dust';

function destroyDustVolume(volume: DustVolume): void {
  volume.texture.destroy();
  volume.occupancyTexture.destroy();
}

/**
 * the dust pyramid's asset slot, construction-pure. The slot is the
 * textures' one owner, since two renderers read them: a commit frees the volume it replaces (a tier
 * switch), which the slot itself never does once a commit has run. The sidecar is read again after
 * the load (an HTTP-cache hit, as the detail region's read is) for its native peak, and the level-0
 * index for the march's occupancy texture.
 */
export function createDustVolumeSlot(
  device: GPUDevice,
): AssetSlot<DustVolume, VolumePyramidRequest> {
  let held: DustVolume | null = null;
  return createAssetSlot<DustVolume, VolumePyramidRequest>({
    name: EDENHOFER_DUST_ENTRY.id,
    fetch: async (req, signal, onProgress) => {
      const volume = await loadVolumePyramid(device, req, signal, onProgress);
      try {
        const { levelMax, dataBox } = await fetchVolumePyramidSidecar(req.binBaseName, signal);
        const occupancy = await fetchDustOccupancy(device, req.binBaseName, dataBox.dims, signal);
        // Gain 1, not the loader's per-tier stretch: min(code · gain, 1) at L2's 3.82 would flatten
        // every region voxel denser than the 8 pc block-mean peak.
        return {
          ...volume,
          gain: 1,
          nativePeak: levelMax[0],
          occupancyTexture: uploadDustOccupancy(device, occupancy),
        };
      } catch (error) {
        volume.texture.destroy();
        throw error;
      }
    },
    commit: async (volume) => {
      if (held) destroyDustVolume(held);
      held = volume;
    },
    onRelease: (volume) => {
      destroyDustVolume(volume);
      held = null;
    },
    dispose: destroyDustVolume,
  });
}
