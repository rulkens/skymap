/**
 * createDustVolumeSlot — the dust pyramid's asset slot, construction-pure. The slot is the texture's
 * one owner, since two renderers borrow it: a commit frees the volume it replaces (a tier switch),
 * which the slot itself never does once a commit has run, then hands the new one to `onCommit` (the
 * glow's borrow). The sidecar is read before the load for its code curve and code top (the load's
 * own read is an HTTP-cache hit).
 */

import type { AssetSlot } from '../../../../../packages/shared/src/@types/loading/AssetSlot';
import type { DustVolume } from '../@types/DustVolume';
import type { VolumePyramidRequest } from '../../../../@types/data/volume/VolumePyramidRequest';
import { createAssetSlot } from '../../../../../packages/shared/src/services/loading/AssetSlot';
import { loadVolumePyramid } from '../../../../services/loading/volume/loadVolumePyramid';
import { fetchVolumePyramidSidecar } from '../../../../services/loading/volume/fetchVolumePyramidSidecar';
import { EDENHOFER_DUST_ENTRY } from '../../sources/edenhofer-dust';
import { DUST_CODE_CURVE } from '../data/dustCodeCurve';

export function createDustVolumeSlot(
  device: GPUDevice,
  onCommit: (volume: DustVolume) => void,
): AssetSlot<DustVolume, VolumePyramidRequest> {
  let held: DustVolume | null = null;
  return createAssetSlot<DustVolume, VolumePyramidRequest>({
    name: EDENHOFER_DUST_ENTRY.id,
    fetch: async (req, signal, onProgress) => {
      const { codeCurve, codeTop } = await fetchVolumePyramidSidecar(req.binBaseName, signal);
      // Before the load: a retry then refetches the sidecar, not the pyramid.
      if (codeCurve !== DUST_CODE_CURVE) {
        throw new Error(
          `${req.binBaseName}: codes on '${codeCurve}', the march decodes '${DUST_CODE_CURVE}' (re-run npm run build-dust)`,
        );
      }
      const volume = await loadVolumePyramid(device, req, signal, onProgress);
      // Gain 1, not the loader's per-tier stretch: min(code · gain, 1) at L2's 3.82 would flatten
      // every region voxel denser than the 8 pc block-mean peak.
      return { ...volume, gain: 1, codeTop };
    },
    commit: async (volume) => {
      held?.texture.destroy();
      held = volume;
      onCommit(volume);
    },
    onRelease: (volume) => {
      volume.texture.destroy();
      held = null;
    },
    dispose: (volume) => volume.texture.destroy(),
  });
}
