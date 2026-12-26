/**
 * prefilterCubeGgxPipelines — the GGX prefilter pipeline as data, for a probe cube's format.
 */

import PREFILTER_CUBE from '../shaders/prefilterCube/prefilterCube.wesl?static';
import type { RenderPipelineSpec } from '../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import { bindGroupLayoutOf } from '../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';

/** `PrefilterParams` in the shader: face u32, roughness f32, sampleCount u32, pad. */
export const PREFILTER_PARAMS_BYTES = 16;

export const PREFILTER_CUBE_LAYOUT = bindGroupLayoutOf(PREFILTER_CUBE, 0, {
  // One buffer holds every mip and face's params; each pass binds its slice by offset.
  params: { hasDynamicOffset: true },
});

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
