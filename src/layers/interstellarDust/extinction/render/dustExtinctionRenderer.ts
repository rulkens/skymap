/**
 * dustExtinctionRenderer — the fullscreen extinction march into the `rgba32uint` extinction row
 * (`shaders/dustExtinction/`). It owns pipelines, samplers, the uniform ring, the region placeholder
 * and the volume's occupancy texture: the pyramid and the region texture are borrowed, so group 1
 * (and the occupancy) is rebuilt when the committed volume changes identity and group 2 when the
 * host attaches another texture.
 */

import type { DustVolume } from '../../volume/@types/DustVolume';
import type { DustExtinctionRenderer } from '../@types/DustExtinctionRenderer';
import { createShaderModuleWithDevLog } from '../../../../../packages/shared/src/services/gpu/shaderCompileLogger';
import { createViewSlotUniformRing } from '../../../../utils/gpu/createViewSlotUniformRing';
import {
  REGION_UNIFORM_BYTES,
  writeRegionUniforms,
} from '../../../../services/gpu/lib/regionUniforms';
import { DUST_EXTINCTION_UNIFORM_BYTES } from './packDustExtinctionUniforms';
import vsCode from '../../../../services/gpu/shaders/dustExtinction/vertex.wesl?static';
import fsCode from '../../../../services/gpu/shaders/dustExtinction/fragment.wesl?static';

const LABEL = 'dust-extinction';

export function createDustExtinctionRenderer(
  device: GPUDevice,
  jitterMask: GPUTexture,
): DustExtinctionRenderer {
  const jitterMaskView = jitterMask.createView();
  const volumeSampler = device.createSampler({
    label: `${LABEL}-volume-sampler`,
    magFilter: 'linear',
    minFilter: 'linear',
    mipmapFilter: 'linear',
  });
  // The region texture is toroidal (a brick's slot is its coordinates mod K), hence repeat.
  const regionSampler = device.createSampler({
    label: `${LABEL}-region-sampler`,
    magFilter: 'linear',
    minFilter: 'linear',
    addressModeU: 'repeat',
    addressModeV: 'repeat',
    addressModeW: 'repeat',
  });

  const uniformBgl = device.createBindGroupLayout({
    label: `${LABEL}-bgl-uniforms`,
    entries: [{ binding: 0, visibility: GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } }],
  });
  const volumeBgl = device.createBindGroupLayout({
    label: `${LABEL}-bgl-volume`,
    entries: [
      { binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: { viewDimension: '3d' } },
      { binding: 1, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
      { binding: 2, visibility: GPUShaderStage.FRAGMENT, texture: { viewDimension: '2d' } },
      {
        binding: 3,
        visibility: GPUShaderStage.FRAGMENT,
        texture: { sampleType: 'uint', viewDimension: '3d' },
      },
    ],
  });
  const regionBgl = device.createBindGroupLayout({
    label: `${LABEL}-bgl-region`,
    entries: [
      { binding: 0, visibility: GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } },
      { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: { viewDimension: '3d' } },
      { binding: 2, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
    ],
  });
  const layout = device.createPipelineLayout({
    label: `${LABEL}-pipeline-layout`,
    bindGroupLayouts: [uniformBgl, volumeBgl, regionBgl],
  });

  const vsModule = createShaderModuleWithDevLog(device, vsCode, 'dustExtinction.vertex');
  const fsModule = createShaderModuleWithDevLog(device, fsCode, 'dustExtinction.fragment');
  // Indexed by REGION (0 base only, 1 steady, 2 fading), all built here so a WGSL error in any
  // variant shows at creation. No blend: integer targets take none.
  const pipelines = [0, 1, 2].map((variant) =>
    device.createRenderPipeline({
      label: `${LABEL}-pipeline-region${variant}`,
      layout,
      vertex: { module: vsModule, entryPoint: 'vs' },
      fragment: {
        module: fsModule,
        entryPoint: 'fs',
        constants: { REGION: variant },
        targets: [{ format: 'rgba32uint' }],
      },
    }),
  );

  const ring = createViewSlotUniformRing({
    device,
    label: `${LABEL}-uniforms`,
    byteSize: DUST_EXTINCTION_UNIFORM_BYTES,
    layout: uniformBgl,
  });

  // Group 2 must be bound in every variant; without a region it gets a 1³ texture and a zero block.
  const regionBuffer = device.createBuffer({
    label: `${LABEL}-region-uniforms`,
    size: REGION_UNIFORM_BYTES,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  const regionScratch = new Float32Array(REGION_UNIFORM_BYTES / 4);
  const placeholderTexture = device.createTexture({
    label: `${LABEL}-region-placeholder`,
    size: { width: 1, height: 1, depthOrArrayLayers: 1 },
    format: 'r8unorm',
    dimension: '3d',
    usage: GPUTextureUsage.TEXTURE_BINDING,
  });
  const regionBindGroupOf = (texture: GPUTexture): GPUBindGroup =>
    device.createBindGroup({
      label: `${LABEL}-bg-region`,
      layout: regionBgl,
      entries: [
        { binding: 0, resource: { buffer: regionBuffer } },
        { binding: 1, resource: texture.createView() },
        { binding: 2, resource: regionSampler },
      ],
    });
  const placeholderBindGroup = regionBindGroupOf(placeholderTexture);
  let regionBindGroup: GPUBindGroup | null = null;

  let boundVolume: DustVolume | null = null;
  let volumeBindGroup: GPUBindGroup | null = null;
  let occupancyTexture: GPUTexture | null = null;

  return {
    label: 'dustExtinctionRenderer',

    attachRegion(texture) {
      regionBindGroup = texture === null ? null : regionBindGroupOf(texture);
    },

    draw(pass, { volume, region, uniforms, viewSlot }) {
      if (volume !== boundVolume) {
        boundVolume = volume;
        const { grid, codes } = volume.occupancy;
        occupancyTexture?.destroy();
        occupancyTexture = device.createTexture({
          label: `${LABEL}-occupancy`,
          size: { width: grid[0], height: grid[1], depthOrArrayLayers: grid[2] },
          format: 'r8uint',
          dimension: '3d',
          usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
        });
        device.queue.writeTexture(
          { texture: occupancyTexture },
          codes,
          { bytesPerRow: grid[0], rowsPerImage: grid[1] },
          { width: grid[0], height: grid[1], depthOrArrayLayers: grid[2] },
        );
        volumeBindGroup = device.createBindGroup({
          label: `${LABEL}-bg-volume`,
          layout: volumeBgl,
          entries: [
            { binding: 0, resource: volume.texture.createView() },
            { binding: 1, resource: volumeSampler },
            { binding: 2, resource: jitterMaskView },
            { binding: 3, resource: occupancyTexture.createView() },
          ],
        });
      }
      ring.writeSlot(viewSlot, uniforms);
      const bound = region !== null && regionBindGroup !== null;
      // The region is once-planned, so every view of a frame writes the same block.
      if (bound) {
        writeRegionUniforms(regionScratch, region);
        device.queue.writeBuffer(regionBuffer, 0, regionScratch);
      }
      pass.setPipeline(pipelines[!bound ? 0 : region.fade ? 2 : 1]!);
      pass.setBindGroup(0, ring.bindGroupOf(viewSlot));
      pass.setBindGroup(1, volumeBindGroup);
      pass.setBindGroup(2, bound ? regionBindGroup : placeholderBindGroup);
      pass.draw(3);
    },

    destroy() {
      ring.destroy();
      regionBuffer.destroy();
      placeholderTexture.destroy();
      occupancyTexture?.destroy();
      occupancyTexture = null;
      boundVolume = null;
      volumeBindGroup = null;
      regionBindGroup = null;
    },
  };
}
