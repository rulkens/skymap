import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import type { DustExtinctionDef } from '../../@types/DustExtinctionDef';
import type { DustExtinctionDraw } from '../../@types/DustExtinctionDraw';
import { bindGroup } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import { sizedBufferBinding } from '../../../../../services/gpu/resources/sizedBufferBinding';
import { UNIFORM_SLOT_STRIDE } from '../../../../../services/gpu/resources/uniformSlotStride';
import { VOLUME_REGION_UNIFORMS } from '../../../../../services/gpu/renderers/volumeField/render/uniforms/volumeRegionUniforms';
import { writeUniformBuffer } from '../../../../../utils/gpu/writeUniformBuffer';
import { DUST_EXTINCTION_REGION_LAYOUT } from '../layouts/dustExtinctionRegionLayout';
import { DUST_EXTINCTION_UNIFORMS_LAYOUT } from '../layouts/dustExtinctionUniformsLayout';
import { DUST_EXTINCTION_VOLUME_LAYOUT } from '../layouts/dustExtinctionVolumeLayout';
import { DUST_EXTINCTION_UNIFORMS } from '../uniforms/dustExtinctionUniforms';

const NO_FADE = [0, 0, 0] as const;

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
  if (bound) {
    const { fade } = region;
    writeUniformBuffer(device, resources.regionUniforms, VOLUME_REGION_UNIFORMS, {
      settledLo: region.settledLo,
      voxelMpc: region.voxelMpc,
      settledHi: region.settledHi,
      fadeW: fade ? fade.w : 0,
      texScale: region.texScale,
      intoLo: fade ? fade.intoLo : NO_FADE,
      intoHi: fade ? fade.intoHi : NO_FADE,
      outLo: fade ? fade.outLo : NO_FADE,
      outHi: fade ? fade.outHi : NO_FADE,
    });
  }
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
      occupancy: volume.occupancyTexture,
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
  pass.setPipeline(
    !bound ? pipelines.region0 : region.fade ? pipelines.region2 : pipelines.region1,
  );
  pass.draw(3);
};
