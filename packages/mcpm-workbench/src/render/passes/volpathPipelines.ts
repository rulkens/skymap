/**
 * volpathPipelines — the path-trace compute and resolve blit as data. The divisor>1 upsample
 * is the shared traceUpsamplePipeline. The trace grid binds read-only, not via io.wesl's
 * read_write, so the sim's COMPUTE layouts do not apply.
 */
import type { ComputePipelineSpec } from '../../../../shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import type { RenderPipelineSpec } from '../../../../shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ShaderSource } from '../../../../shared/src/@types/rendering/pipelines/ShaderSource';
import { bindGroupLayoutSpec } from '../../../../shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../shared/src/services/gpu/pipelines/bufferEntry';
import vertexWgsl from '../../../../../src/services/gpu/shaders/mcpm/vertex.wesl?static';
import volpathBlitWgsl from '../../../../../src/services/gpu/shaders/mcpm/volpathBlit.wesl?static';

const CS = GPUShaderStage.COMPUTE;

export const VOLPATH_FRAME_LAYOUT = bindGroupLayoutSpec('mcpm-volpath-frame-layout', [
  bufferEntry(0, CS, 'uniform'),
  bufferEntry(1, CS, 'uniform'),
  bufferEntry(2, CS, 'storage'),
]);
export const VOLPATH_SCENE_LAYOUT = bindGroupLayoutSpec('mcpm-volpath-scene-layout', [
  bufferEntry(0, CS, 'read-only-storage'),
  { binding: 1, visibility: CS, texture: { sampleType: 'float' } },
  { binding: 2, visibility: CS, sampler: { type: 'filtering' } },
]);
export const VOLPATH_BLIT_LAYOUT = bindGroupLayoutSpec('mcpm-volpath-blit-layout', [
  bufferEntry(0, GPUShaderStage.FRAGMENT, 'uniform'),
  bufferEntry(1, GPUShaderStage.FRAGMENT, 'read-only-storage'),
]);

/** `module` is volpath.wesl specialised to the grid element, so it is per pass, not static. */
export function volpathTracePipeline(module: ShaderSource): ComputePipelineSpec {
  return {
    label: 'mcpm-volpath',
    layout: [VOLPATH_FRAME_LAYOUT, VOLPATH_SCENE_LAYOUT],
    compute: { module, entryPoint: 'cs' },
  };
}

export function volpathBlitPipeline(
  targetFormat: GPUTextureFormat,
  blend: GPUBlendState,
): RenderPipelineSpec {
  return {
    label: 'mcpm-volpath-blit',
    layout: [VOLPATH_BLIT_LAYOUT],
    vertex: { module: vertexWgsl, entryPoint: 'vs' },
    fragment: {
      module: volpathBlitWgsl,
      entryPoint: 'fs',
      targets: [{ format: targetFormat, blend }],
    },
    primitive: { topology: 'triangle-list' },
  };
}
