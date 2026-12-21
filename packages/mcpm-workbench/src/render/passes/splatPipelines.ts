/** splatPipelines — the splat transform (compute) and blit (render) pipelines as data. */
import type { ComputePipelineSpec } from '../../../../shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import type { RenderPipelineSpec } from '../../../../shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import { bindGroupLayoutOf } from '../../../../shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import transformWgsl from '../../../../../src/services/gpu/shaders/mcpm/splatTransform.wesl?static';
import vertexWgsl from '../../../../../src/services/gpu/shaders/mcpm/vertex.wesl?static';
import blitWgsl from '../../../../../src/services/gpu/shaders/mcpm/splatBlit.wesl?static';

export const SPLAT_SIM_LAYOUT = bindGroupLayoutOf(transformWgsl, 0);
export const SPLAT_AGENT_LAYOUT = bindGroupLayoutOf(transformWgsl, 1);
export const SPLAT_TRANSFORM_LAYOUT = bindGroupLayoutOf(transformWgsl, 2);
export const SPLAT_BLIT_LAYOUT = bindGroupLayoutOf(blitWgsl, 0);

export const SPLAT_TRANSFORM_PIPELINE: ComputePipelineSpec = {
  label: 'mcpm-splat-transform',
  layout: [SPLAT_SIM_LAYOUT, SPLAT_AGENT_LAYOUT, SPLAT_TRANSFORM_LAYOUT],
  compute: { module: transformWgsl, entryPoint: 'cs' },
};

export function splatBlitPipeline(
  targetFormat: GPUTextureFormat,
  blend: GPUBlendState,
): RenderPipelineSpec {
  return {
    label: 'mcpm-splat-blit',
    layout: [SPLAT_BLIT_LAYOUT],
    vertex: { module: vertexWgsl, entryPoint: 'vs' },
    fragment: { module: blitWgsl, entryPoint: 'fs', targets: [{ format: targetFormat, blend }] },
    primitive: { topology: 'triangle-list' },
  };
}
