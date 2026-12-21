import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import type { DustExtinctionDef } from '../../@types/DustExtinctionDef';
import type { DustExtinctionDraw } from '../../@types/DustExtinctionDraw';
import { bindGroup } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import { sizedBufferBinding } from '../../../../../services/gpu/resources/sizedBufferBinding';
import { UNIFORM_SLOT_STRIDE } from '../../../../../services/gpu/resources/uniformSlotStride';
import { volumeRegionVariant } from '../../../../../services/gpu/renderers/volumeField/utils/volumeRegionVariant';
import { writeVolumeRegionUniforms } from '../../../../../services/gpu/renderers/volumeField/utils/writeVolumeRegionUniforms';
import { writeUniformBuffer } from '../../../../../utils/gpu/writeUniformBuffer';
import { DUST_EXTINCTION_REGION_LAYOUT } from '../layouts/dustExtinctionRegionLayout';
import { DUST_EXTINCTION_UNIFORMS_LAYOUT } from '../layouts/dustExtinctionUniformsLayout';
import { DUST_EXTINCTION_VOLUME_LAYOUT } from '../layouts/dustExtinctionVolumeLayout';
import { DUST_EXTINCTION_UNIFORMS } from '../uniforms/dustExtinctionUniforms';

/**
 * One view's march: the covering triangle through the REGION variant the frame's region asks for.
 * `jitterMask` is the glow renderer's (one mask, one slot filling it). The region box is once-planned,
 * so every view of a frame writes the same block.
 */
export const drawDustExtinction: DrawFn<
  DustExtinctionDef,
  [jitterMask: GPUTexture, args: DustExtinctionDraw]
> = (pass, march, jitterMask, { volume, region, regionTexture, uniforms, viewSlot }) => {
  const { device, pipelines, resources } = march;
  const offset = viewSlot * UNIFORM_SLOT_STRIDE;
  writeUniformBuffer(device, resources.uniforms, DUST_EXTINCTION_UNIFORMS, uniforms, offset);
  const bound = region !== null && regionTexture !== null;
  if (bound) writeVolumeRegionUniforms(device, resources.regionUniforms, region);
  pass.setBindGroup(
    0,
    bindGroup(device, DUST_EXTINCTION_UNIFORMS_LAYOUT, {
      uniforms: sizedBufferBinding(resources.uniforms, DUST_EXTINCTION_UNIFORMS.size, offset),
    }),
  );
  pass.setBindGroup(
    1,
    bindGroup(device, DUST_EXTINCTION_VOLUME_LAYOUT, {
      volume: volume.texture,
      volumeSampler: resources.volumeSampler,
      jitterMask,
    }),
  );
  pass.setBindGroup(
    2,
    bindGroup(device, DUST_EXTINCTION_REGION_LAYOUT, {
      region: resources.regionUniforms,
      regionTex: bound ? regionTexture : resources.regionPlaceholder,
      regionSampler: resources.regionSampler,
    }),
  );
  pass.setPipeline(pipelines[`region${volumeRegionVariant(bound ? region : null)}`]);
  pass.draw(3);
};
