import type { LayerCoreDeps } from '../../@types/engine/layer/LayerCoreDeps';
import type { CosmicWebDensityFieldId } from './@types/CosmicWebDensityFieldId';
import type { CosmicWebDensityRuntime } from './@types/CosmicWebDensityRuntime';
import type { CosmicWebDensitySlotDeps } from './@types/CosmicWebDensitySlotDeps';

import { HDR_TARGET_FORMAT } from '../../data/renderTargetFormats';
import { createVolumeFieldRenderer } from '../../services/gpu/renderers/volumeField/render/volumeFieldRenderer';
import { createVolumeLevelsRenderer } from '../../services/gpu/renderers/volumeField/render/volumeLevelsRenderer';
import { releaseResources } from '../../services/gpu/resources/releaseResources';
import { createAdditiveUpsampleRenderer } from '../../services/gpu/renderers/upsample/render/additiveUpsampleRenderer';
import { COSMIC_WEB_DENSITY_SOURCE_ROWS } from './sources/cosmicWebDensitySourceRows';
import { createCosmicWebDensitySlot } from './densityCubes/load/createCosmicWebDensitySlot';
import { createCosmicWebDensityFetcher } from './densityCubes/load/createCosmicWebDensityFetcher';
import { createJitterMaskSlot } from '../../services/loading/volume/createJitterMaskSlot';
import { createDetailRegionHost } from '../../services/loading/volume/detailRegion/load/createDetailRegionHost';

/**
 * create — the density family's construction in dependency order: the one
 * renderer holding every cube and the jitter mask texture it binds (filled by
 * the mask's own slot), the LEVELS debug twins, its upsample, one slot per source
 * row committing into the renderer, then the detail regions lending it
 * textures. No fade is driven here: each asset row's `gates` lets core fade a
 * cube in on its slot's commit.
 */
export async function create(deps: LayerCoreDeps): Promise<CosmicWebDensityRuntime> {
  const options = { targetFormat: HDR_TARGET_FORMAT };
  const regionTextures = new Map<CosmicWebDensityFieldId, GPUTexture>();
  const renderer = createVolumeFieldRenderer(deps.ctx.device, options);
  const upsample = createAdditiveUpsampleRenderer(deps.ctx.device, {
    targetFormat: HDR_TARGET_FORMAT,
  });
  const slotDeps: CosmicWebDensitySlotDeps = {
    fetch: createCosmicWebDensityFetcher(deps.ctx.device),
  };
  return {
    renderer,
    levels: createVolumeLevelsRenderer(deps.ctx.device, options),
    upsample,
    jitterMaskSlot: createJitterMaskSlot(
      deps.ctx.device,
      renderer.resources.jitterMask,
      'jitter-mask',
    ),
    // `Object.fromEntries` widens keys to `string`; the rows tuple names every field id.
    slots: Object.fromEntries(
      COSMIC_WEB_DENSITY_SOURCE_ROWS.map((entry) => [
        entry.id,
        createCosmicWebDensitySlot(entry, slotDeps),
      ]),
    ) as CosmicWebDensityRuntime['slots'],
    regions: createDetailRegionHost<CosmicWebDensityFieldId>({
      device: deps.ctx.device,
      requestRender: deps.requestRender,
      rows: COSMIC_WEB_DENSITY_SOURCE_ROWS,
      attachOf: (id) => (texture) => {
        if (texture === null) {
          regionTextures.delete(id);
          releaseResources(renderer.resources.regions, id);
        } else regionTextures.set(id, texture);
      },
    }),
    regionTextures,
  };
}
