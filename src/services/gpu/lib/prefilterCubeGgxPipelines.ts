/**
 * prefilterCubeGgxPipelines — the GGX prefilter pipeline as data, for a probe cube's format.
 */

import prefilterCode from '../shaders/prefilterCube/prefilterCube.wesl?static';
import type { RenderPipelineSpec } from '../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ShaderSource } from '../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { bindGroupLayoutSpec } from '../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';

const PREFILTER_CUBE: ShaderSource = { label: 'prefilterCube', code: prefilterCode };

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

export function prefilterCubeGgxPipeline(format: GPUTextureFormat): RenderPipelineSpec {
  return {
    label: 'prefilterCube-pipeline',
    layout: [PREFILTER_CUBE_LAYOUT],
    vertex: { module: PREFILTER_CUBE, entryPoint: 'vs' },
    fragment: { module: PREFILTER_CUBE, entryPoint: 'fs', targets: [{ format }] },
    primitive: { topology: 'triangle-list' },
  };
}
