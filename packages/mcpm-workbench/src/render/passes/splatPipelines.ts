/** splatPipelines — the splat transform (compute) and blit (render) pipelines as data. */
import type { ComputePipelineSpec } from '../../../../shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import type { RenderPipelineSpec } from '../../../../shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import { bindGroupLayoutSpec } from '../../../../shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../shared/src/services/gpu/pipelines/bufferEntry';
import transformWgsl from '../../../../../src/services/gpu/shaders/mcpm/splatTransform.wesl?static';
import vertexWgsl from '../../../../../src/services/gpu/shaders/mcpm/vertex.wesl?static';
import blitWgsl from '../../../../../src/services/gpu/shaders/mcpm/splatBlit.wesl?static';

const CS = GPUShaderStage.COMPUTE;

export const SPLAT_SIM_LAYOUT = bindGroupLayoutSpec('mcpm-splat-sim-layout', [
  bufferEntry(0, CS, 'uniform'),
]);
export const SPLAT_AGENT_LAYOUT = bindGroupLayoutSpec('mcpm-splat-agent-layout', [
  bufferEntry(3, CS, 'storage'),
  bufferEntry(4, CS, 'storage'),
  bufferEntry(5, CS, 'storage'),
]);
export const SPLAT_TRANSFORM_LAYOUT = bindGroupLayoutSpec('mcpm-splat-transform-layout', [
  bufferEntry(0, CS, 'uniform'),
  bufferEntry(1, CS, 'storage'),
  bufferEntry(2, CS, 'uniform'),
]);
export const SPLAT_BLIT_LAYOUT = bindGroupLayoutSpec('mcpm-splat-blit-layout', [
  bufferEntry(0, GPUShaderStage.FRAGMENT, 'uniform'),
  bufferEntry(1, GPUShaderStage.FRAGMENT, 'read-only-storage'),
]);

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
