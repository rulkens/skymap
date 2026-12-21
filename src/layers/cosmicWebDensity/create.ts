/**
 * create — the density family's construction in dependency order: the jitter
 * mask texture (bound by the renderer from the start, filled by its own slot),
 * the one renderer holding every cube, its upsample, one slot per source
 * row committing into the renderer, then the detail regions lending it
 * textures. No fade is driven here: each asset row's `gates` lets core fade a
 * cube in on its slot's commit.
 */

import type { LayerCoreDeps } from '../../@types/engine/layer/LayerCoreDeps';
import type { CosmicWebDensityFieldId } from './@types/CosmicWebDensityFieldId';
import type { CosmicWebDensityRuntime } from './@types/CosmicWebDensityRuntime';
import type { CosmicWebDensitySlotDeps } from './@types/CosmicWebDensitySlotDeps';

import { HDR_TARGET_FORMAT } from '../../data/renderTargetFormats';
import { BLUE_NOISE_MASK_SIZE, BLUE_NOISE_MASK_SLICES } from '../../data/volume/blueNoiseMask';
import { createVolumeFieldRenderer } from '../../services/gpu/renderers/volumeField/volumeFieldRenderer';
import { createAdditiveUpsample } from '../../services/gpu/passes/additiveUpsample';
import { COSMIC_WEB_DENSITY_SOURCE_ROWS } from './sources/cosmicWebDensitySourceRows';
import { createCosmicWebDensitySlot } from './densityCubes/load/createCosmicWebDensitySlot';
import { createCosmicWebDensityFetcher } from './densityCubes/load/createCosmicWebDensityFetcher';
import { createJitterMaskSlot } from './densityCubes/load/createJitterMaskSlot';
import { createDetailRegionHost } from '../../services/loading/volume/detailRegion/load/createDetailRegionHost';

export async function create(deps: LayerCoreDeps): Promise<CosmicWebDensityRuntime> {
  const jitterMask = deps.ctx.device.createTexture({
    label: 'scalarVolume-jitter-mask',
    size: [BLUE_NOISE_MASK_SIZE, BLUE_NOISE_MASK_SIZE * BLUE_NOISE_MASK_SLICES],
    format: 'r8unorm',
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
  });
  const [renderer, upsample] = await Promise.all([
    createVolumeFieldRenderer<CosmicWebDensityFieldId>({
      device: deps.ctx.device,
      targetFormat: HDR_TARGET_FORMAT,
      jitterMask,
      requestRender: deps.requestRender,
    }),
    createAdditiveUpsample(deps.ctx.device, HDR_TARGET_FORMAT),
  ]);
  const slotDeps: CosmicWebDensitySlotDeps = {
    renderer,
    fetch: createCosmicWebDensityFetcher(deps.ctx.device),
  };
  return {
    renderer,
    upsample,
    jitterMask,
    jitterMaskSlot: createJitterMaskSlot(deps.ctx.device, jitterMask),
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
      attachOf: (id) => (texture) => renderer.attachRegion(id, texture),
    }),
  };
}
