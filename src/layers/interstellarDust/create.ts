/**
 * create — the pyramid slot, the jitter mask (bound by both marches from the start, filled by its
 * own slot), the extinction march and the glow, then the detail region host, which lends its one
 * texture to both renderers. No fade is driven here: the asset row's `gates` does it.
 */

import type { LayerCoreDeps } from '../../@types/engine/layer/LayerCoreDeps';
import type { InterstellarDustFieldId } from './@types/InterstellarDustFieldId';
import type { InterstellarDustRuntime } from './@types/InterstellarDustRuntime';
import { BLUE_NOISE_MASK_SIZE, BLUE_NOISE_MASK_SLICES } from '../../data/volume/blueNoiseMask';
import { createDetailRegionHost } from '../../services/loading/volume/detailRegion/load/createDetailRegionHost';
import { createJitterMaskSlot } from '../../services/loading/volume/createJitterMaskSlot';
import { INTERSTELLAR_DUST_SOURCE_ROWS } from './sources/interstellarDustSourceRows';
import { createDustVolumeSlot } from './volume/load/createDustVolumeSlot';
import { createDustExtinctionRenderer } from './extinction/render/dustExtinctionRenderer';
import { createDustGlow } from './glow/render/createDustGlow';
import { EDENHOFER_DUST_ENTRY } from './sources/edenhofer-dust';

export function create(deps: LayerCoreDeps): InterstellarDustRuntime {
  const { device } = deps.ctx;
  const jitterMask = device.createTexture({
    label: 'dust-jitter-mask',
    size: [BLUE_NOISE_MASK_SIZE, BLUE_NOISE_MASK_SIZE * BLUE_NOISE_MASK_SLICES],
    format: 'r8unorm',
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
  });
  const extinction = createDustExtinctionRenderer(device, jitterMask);
  const glow = createDustGlow(device, deps.fadeBgl, jitterMask);
  return {
    volume: createDustVolumeSlot(device, glow.bind),
    regions: createDetailRegionHost<InterstellarDustFieldId>({
      device,
      requestRender: deps.requestRender,
      rows: INTERSTELLAR_DUST_SOURCE_ROWS,
      attachOf: () => (texture) => {
        extinction.attachRegion(texture);
        glow.renderer.attachRegion(EDENHOFER_DUST_ENTRY.id, texture);
      },
    }),
    extinction,
    glow,
    jitterMask,
    jitterMaskSlot: createJitterMaskSlot(device, jitterMask, 'dust-jitter-mask'),
  };
}
