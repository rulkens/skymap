/**
 * prefilterCubeGgxPipelines — the GGX prefilter pipeline as data, for a probe cube's format.
 */

import { specFamily } from '../../../../packages/shared/src/services/gpu/pipelines/specFamily';
import PREFILTER_CUBE from '../shaders/prefilterCube/prefilterCube.wesl?static';
import type { RenderPipelineSpec } from '../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import { bindGroupLayoutSpec } from '../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';

/** `PrefilterParams` in the shader: face u32, roughness f32, sampleCount u32, pad. */
export const PREFILTER_PARAMS_BYTES = 16;

export const PREFILTER_CUBE_LAYOUT = bindGroupLayoutSpec('prefilterCube-bgl', [
  {
    binding: 0,
    visibility: GPUShaderStage.FRAGMENT,
    texture: { sampleType: 'float', viewDimension: 'cube' },
  },
  { binding: 1, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
  {
    binding: 2,
    visibility: GPUShaderStage.FRAGMENT,
    buffer: { type: 'uniform', hasDynamicOffset: true, minBindingSize: PREFILTER_PARAMS_BYTES },
  },
]);

export const prefilterCubeGgxPipeline = specFamily(
  (format: GPUTextureFormat): RenderPipelineSpec => {
    return {
      label: 'prefilterCube-pipeline',
      layout: [PREFILTER_CUBE_LAYOUT],
      vertex: { module: PREFILTER_CUBE, entryPoint: 'vs' },
      fragment: { module: PREFILTER_CUBE, entryPoint: 'fs', targets: [{ format }] },
      primitive: { topology: 'triangle-list' },
    };
  },
);
