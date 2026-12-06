/**
 * create — the pyramid slot, the jitter mask (texture bound by the march from the start, filled by
 * its own slot), the extinction march, then the detail region host. The region lends its texture to
 * every `regionSinks` entry, read at attach time, so each renderer that reads it is pushed before
 * the host can attach. No fade is driven here: the asset row's `gates` does it.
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

export function create(deps: LayerCoreDeps): InterstellarDustRuntime {
  const { device } = deps.ctx;
  const jitterMask = device.createTexture({
    label: 'dust-jitter-mask',
    size: [BLUE_NOISE_MASK_SIZE, BLUE_NOISE_MASK_SIZE * BLUE_NOISE_MASK_SLICES],
    format: 'r8unorm',
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
  });
  const extinction = createDustExtinctionRenderer(device, jitterMask);
  const regionSinks: InterstellarDustRuntime['regionSinks'] = [extinction.attachRegion];
  return {
    volume: createDustVolumeSlot(device),
    regions: createDetailRegionHost<InterstellarDustFieldId>({
      device,
      requestRender: deps.requestRender,
      rows: INTERSTELLAR_DUST_SOURCE_ROWS,
      attachOf: () => (texture) => {
        for (const sink of regionSinks) sink(texture);
      },
    }),
    regionSinks,
    extinction,
    jitterMask,
    jitterMaskSlot: createJitterMaskSlot(device, jitterMask, 'dust-jitter-mask'),
  };
}
