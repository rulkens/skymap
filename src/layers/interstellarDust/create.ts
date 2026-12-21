import type { LayerCoreDeps } from '../../@types/engine/layer/LayerCoreDeps';
import type { InterstellarDustFieldId } from './@types/InterstellarDustFieldId';
import type { InterstellarDustRuntime } from './@types/InterstellarDustRuntime';
import { HDR_TARGET_FORMAT } from '../../data/renderTargetFormats';
import { createDetailRegionHost } from '../../services/loading/volume/detailRegion/load/createDetailRegionHost';
import { createJitterMaskSlot } from '../../services/loading/volume/createJitterMaskSlot';
import { createAdditiveUpsampleRenderer } from '../../services/gpu/renderers/upsample/render/additiveUpsampleRenderer';
import { createVolumeFieldRenderer } from '../../services/gpu/renderers/volumeField/render/volumeFieldRenderer';
import { createVolumeLevelsRenderer } from '../../services/gpu/renderers/volumeField/render/volumeLevelsRenderer';
import { releaseResources } from '../../services/gpu/resources/releaseResources';
import { INTERSTELLAR_DUST_SOURCE_ROWS } from './sources/interstellarDustSourceRows';
import { createDustVolumeSlot } from './volume/load/createDustVolumeSlot';
import { createDustExtinctionRenderer } from './extinction/render/dustExtinctionRenderer';

/**
 * the pyramid slot, the glow's volume renderer (it owns the jitter mask both marches bind,
 * filled by its own slot), the extinction march and the glow's upsample, then the detail region
 * host, which lends its one texture to both marches. No fade is driven here: the asset row's
 * `gates` does it.
 */
export async function create(deps: LayerCoreDeps): Promise<InterstellarDustRuntime> {
  const { device } = deps.ctx;
  const options = { targetFormat: HDR_TARGET_FORMAT };
  const regionTextures = new Map<InterstellarDustFieldId, GPUTexture>();
  const renderer = createVolumeFieldRenderer(device, options);
  return {
    volume: createDustVolumeSlot(device),
    regions: createDetailRegionHost<InterstellarDustFieldId>({
      device,
      requestRender: deps.requestRender,
      rows: INTERSTELLAR_DUST_SOURCE_ROWS,
      attachOf: (id) => (texture) => {
        if (texture === null) {
          regionTextures.delete(id);
          releaseResources(renderer.resources.regions, id);
        } else regionTextures.set(id, texture);
      },
    }),
    regionTextures,
    extinction: createDustExtinctionRenderer(device),
    renderer,
    levels: createVolumeLevelsRenderer(device, options),
    upsample: createAdditiveUpsampleRenderer(device, options),
    jitterMaskSlot: createJitterMaskSlot(device, renderer.resources.jitterMask, 'dust-jitter-mask'),
  };
}
