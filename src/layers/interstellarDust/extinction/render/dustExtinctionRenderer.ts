import type { DustExtinctionRenderer } from '../@types/DustExtinctionRenderer';
import { createRenderer } from '../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../services/gpu/rendererDef';
import { textureSpec } from '../../../../services/gpu/resources/textureSpec';
import { uniformBuffer } from '../../../../services/gpu/resources/uniformBuffer';
import { VIEW_SLOT_COUNT } from '../../../../data/rendering/viewSlotCount.constants';
import { VOLUME_REGION_SAMPLER } from '../../../../services/gpu/renderers/volumeField/render/samplers/volumeRegionSampler';
import { VOLUME_SAMPLER } from '../../../../services/gpu/renderers/volumeField/render/samplers/volumeSampler';
import { VOLUME_REGION_UNIFORMS } from '../../../../services/gpu/renderers/volumeField/render/uniforms/volumeRegionUniforms';
import { DUST_EXTINCTION_UNIFORMS } from './uniforms/dustExtinctionUniforms';
import { dustExtinctionPipeline } from './pipelines/dustExtinctionPipeline';

/**
 * dustExtinctionRenderer — the fullscreen extinction march into the `rgba32uint` extinction row
 * (`shaders/dustExtinction/`). The pyramid, its occupancy texture and the region texture belong to
 * the slot and the region host, the jitter mask to the glow's volume renderer: the march binds them
 * per draw, so a replaced one is a new bind group by itself.
 */
export function createDustExtinctionRenderer(device: GPUDevice): DustExtinctionRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'dustExtinction',
      // All three are made at create so a WGSL error in any variant shows at boot.
      pipelines: {
        region0: dustExtinctionPipeline({ region: 0 }),
        region1: dustExtinctionPipeline({ region: 1 }),
        region2: dustExtinctionPipeline({ region: 2 }),
      },
      resources: {
        uniforms: uniformBuffer(DUST_EXTINCTION_UNIFORMS.size, { slots: VIEW_SLOT_COUNT }),
        regionUniforms: uniformBuffer(VOLUME_REGION_UNIFORMS.size),
        regionPlaceholder: textureSpec({
          size: { width: 1, height: 1, depthOrArrayLayers: 1 },
          format: 'r8unorm',
          dimension: '3d',
          usage: GPUTextureUsage.TEXTURE_BINDING,
        }),
        volumeSampler: VOLUME_SAMPLER,
        regionSampler: VOLUME_REGION_SAMPLER,
      },
    }),
  );
}
