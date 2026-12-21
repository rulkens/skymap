/**
 * traceUpsamplePipeline — the divisor>1 upsample as data, shared by RenderGraph (the
 * trace preview) and volpathPass (its private reduced target): group(0) is the reduced
 * texture plus a linear sampler, nothing else.
 */
import type { RenderPipelineSpec } from '../../../shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import { bindGroupLayoutSpec } from '../../../shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import vertexWgsl from '../../../../src/services/gpu/shaders/mcpm/vertex.wesl?static';
import upsampleWgsl from '../../../../src/services/gpu/shaders/mcpm/traceUpsample.wesl?static';

export const TRACE_UPSAMPLE_LAYOUT = bindGroupLayoutSpec('mcpm-trace-upsample-layout', [
  { binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
  { binding: 1, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
]);

export function traceUpsamplePipeline(
  label: string,
  targetFormat: GPUTextureFormat,
  blend: GPUBlendState,
): RenderPipelineSpec {
  return {
    label,
    layout: [TRACE_UPSAMPLE_LAYOUT],
    vertex: { module: vertexWgsl, entryPoint: 'vs' },
    fragment: {
      module: upsampleWgsl,
      entryPoint: 'fs',
      targets: [{ format: targetFormat, blend }],
    },
    primitive: { topology: 'triangle-list' },
  };
}
