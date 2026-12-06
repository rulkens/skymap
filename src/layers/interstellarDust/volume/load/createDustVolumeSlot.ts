/**
 * createDustVolumeSlot — the dust pyramid's asset slot, construction-pure. The slot is the texture's
 * one owner, since two renderers borrow it: a commit frees the volume it replaces (a tier switch),
 * which the slot itself never does once a commit has run.
 */

import type { AssetSlot } from '../../../../../packages/shared/src/@types/loading/AssetSlot';
import type { GpuVolume } from '../../../../@types/rendering/GpuVolume';
import type { VolumePyramidRequest } from '../../../../@types/data/volume/VolumePyramidRequest';
import { createAssetSlot } from '../../../../../packages/shared/src/services/loading/AssetSlot';
import { loadVolumePyramid } from '../../../../services/loading/volume/loadVolumePyramid';
import { EDENHOFER_DUST_ENTRY } from '../../sources/edenhofer-dust';

export function createDustVolumeSlot(
  device: GPUDevice,
): AssetSlot<GpuVolume, VolumePyramidRequest> {
  let held: GpuVolume | null = null;
  return createAssetSlot<GpuVolume, VolumePyramidRequest>({
    name: EDENHOFER_DUST_ENTRY.id,
    fetch: (req, signal, onProgress) => loadVolumePyramid(device, req, signal, onProgress),
    commit: async (volume) => {
      held?.texture.destroy();
      held = volume;
    },
    onRelease: (volume) => {
      volume.texture.destroy();
      held = null;
    },
    dispose: (volume) => volume.texture.destroy(),
  });
}
