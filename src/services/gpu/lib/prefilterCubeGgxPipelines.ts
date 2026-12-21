/**
 * prefilterCubeGgxPipelines — the GGX prefilter pipeline as data, for a probe cube's format.
 */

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

/** The mesh probe cube's format: the one cube `prefilterCubeGgx` ever filters. */
export const PROBE_FORMAT: GPUTextureFormat = 'rgba16float';

export function prefilterCubeGgxPipeline(format: GPUTextureFormat): RenderPipelineSpec {
  return {
    label: 'prefilterCube-pipeline',
    layout: [PREFILTER_CUBE_LAYOUT],
    vertex: { module: PREFILTER_CUBE, entryPoint: 'vs' },
    fragment: { module: PREFILTER_CUBE, entryPoint: 'fs', targets: [{ format }] },
    primitive: { topology: 'triangle-list' },
  };
}

/** Held once: the capture asks for it every refresh. */
export const PROBE_PREFILTER_PIPELINE = prefilterCubeGgxPipeline(PROBE_FORMAT);
