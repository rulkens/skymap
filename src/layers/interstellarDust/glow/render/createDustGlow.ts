/**
 * createDustGlow — the glow's renderer and upsample. The slot owns the pyramid and the extinction
 * march reads it too, so the renderer only ever `borrow`s it: an `upload` would free the slot's
 * texture on the next re-place or `unload`.
 */

import type { FadeUniformsBgl } from '../../../../@types/rendering/FadeUniformsBgl';
import type { InterstellarDustFieldId } from '../../@types/InterstellarDustFieldId';
import type { DustVolume } from '../../volume/@types/DustVolume';
import type { DustGlow } from '../@types/DustGlow';
import { HDR_TARGET_FORMAT } from '../../../../data/renderTargetFormats';
import { createVolumeFieldRenderer } from '../../../../services/gpu/renderers/volumeField/volumeFieldRenderer';
import { createAdditiveUpsample } from '../../../../services/gpu/passes/additiveUpsample';
import { EDENHOFER_DUST_ENTRY } from '../../sources/edenhofer-dust';

export function createDustGlow(
  device: GPUDevice,
  fadeBgl: FadeUniformsBgl,
  jitterMask: GPUTexture,
): DustGlow {
  const renderer = createVolumeFieldRenderer<InterstellarDustFieldId>({
    device,
    targetFormat: HDR_TARGET_FORMAT,
    fadeBgl,
    jitterMask,
  });
  const upsample = createAdditiveUpsample(device, HDR_TARGET_FORMAT);
  let bound: DustVolume | null = null;
  return {
    renderer,
    upsample,
    bind(volume) {
      if (volume === bound) return;
      bound = volume;
      // Gain 1: every level's codes share the native peak's scale, and the march's min(code · gain, 1)
      // would flatten every 2 pc core denser than the base level's peak (up to 4x it, at L2).
      renderer.borrow(EDENHOFER_DUST_ENTRY.id, { ...volume, gain: 1 }, EDENHOFER_DUST_ENTRY);
    },
    destroy() {
      renderer.destroy();
      upsample.destroy();
      bound = null;
    },
  };
}
