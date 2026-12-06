/**
 * createDustGlow — the glow's renderer and upsample. The slot owns the pyramid and the extinction
 * march reads it too, so the renderer only ever `borrow`s it: an `upload` would free the slot's
 * texture on the next re-place or `unload`.
 */

import type { FadeUniformsBgl } from '../../../../@types/rendering/FadeUniformsBgl';
import type { InterstellarDustFieldId } from '../../@types/InterstellarDustFieldId';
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
  return {
    renderer,
    upsample,
    // A copy with the glow's own gain: the slot's volume stays at gain 1 for the extinction.
    bind: (volume) =>
      renderer.borrow(
        EDENHOFER_DUST_ENTRY.id,
        { ...volume, gain: volume.gain / EDENHOFER_DUST_ENTRY.valueCeiling },
        EDENHOFER_DUST_ENTRY,
      ),
    destroy() {
      renderer.destroy();
      upsample.destroy();
    },
  };
}
