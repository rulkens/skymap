import { specFamily } from '../../../../../packages/shared/src/services/gpu/pipelines/specFamily';
import VERTEX from '../../shaders/domeResample/vertex.wesl?static';
import FRAGMENT from '../../shaders/domeResample/fragment.wesl?static';
import FRAGMENT_OCCLUSION from '../../shaders/domeResample/fragmentOcclusion.wesl?static';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import { bindGroupLayoutSpec } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';

export const DOME_RESAMPLE_LAYOUT = bindGroupLayoutSpec('domeResample-bgl', [
  {
    binding: 0,
    visibility: GPUShaderStage.FRAGMENT,
    texture: { sampleType: 'float', viewDimension: '2d-array' },
  },
  { binding: 1, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
]);

// The masks are a 32-bit float texture: unfilterable, read by `textureLoad` alone.
export const DOME_RESAMPLE_OCCLUSION_LAYOUT = bindGroupLayoutSpec('domeResample-occlusion-bgl', [
  {
    binding: 0,
    visibility: GPUShaderStage.FRAGMENT,
    texture: { sampleType: 'unfilterable-float', viewDimension: '2d-array' },
  },
]);

export const domeResamplePipeline = specFamily(
  (targetFormat: GPUTextureFormat): RenderPipelineSpec => {
    return {
      label: 'domeResample-pipeline',
      layout: [DOME_RESAMPLE_LAYOUT],
      vertex: { module: VERTEX, entryPoint: 'vs' },
      // No blend and no depth: the resample replaces every hdr pixel outright.
      fragment: { module: FRAGMENT, entryPoint: 'fs', targets: [{ format: targetFormat }] },
      primitive: { topology: 'triangle-list' },
    };
  },
);

export const domeResampleOcclusionPipeline = specFamily(
  (occlusionFormat: GPUTextureFormat): RenderPipelineSpec => {
    return {
      label: 'domeResample-occlusion-pipeline',
      layout: [DOME_RESAMPLE_OCCLUSION_LAYOUT],
      vertex: { module: VERTEX, entryPoint: 'vs' },
      fragment: {
        module: FRAGMENT_OCCLUSION,
        entryPoint: 'fs',
        targets: [{ format: occlusionFormat }],
      },
      primitive: { topology: 'triangle-list' },
    };
  },
);
