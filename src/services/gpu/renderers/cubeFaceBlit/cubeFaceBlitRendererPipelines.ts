import blitCode from '../../shaders/cubeFaceBlit/cubeFaceBlit.wesl?static';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ShaderSource } from '../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { bindGroupLayoutSpec } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

const BLIT: ShaderSource = { label: 'cubeFaceBlit', code: blitCode };

export const CUBE_FACE_BLIT_LAYOUT = bindGroupLayoutSpec('cubeFaceBlit-bgl', [
  bufferEntry(0, GPUShaderStage.FRAGMENT, 'uniform'),
  {
    binding: 1,
    visibility: GPUShaderStage.FRAGMENT,
    texture: { sampleType: 'float', viewDimension: 'cube' },
  },
  { binding: 2, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
]);

export function cubeFaceBlitPipeline(targetFormat: GPUTextureFormat): RenderPipelineSpec {
  return {
    label: 'cubeFaceBlit-pipeline',
    layout: [CUBE_FACE_BLIT_LAYOUT],
    vertex: { module: BLIT, entryPoint: 'vs' },
    // No blend and no depthStencil: the blit is the face's first, opaque draw
    // into a depthless COSMO capture step.
    fragment: { module: BLIT, entryPoint: 'fs', targets: [{ format: targetFormat }] },
    primitive: { topology: 'triangle-list' },
  };
}
