import { bindGroupLayoutSpec } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';
import { LUT_FORMAT } from '../../data/lutFormat.constants';

// group 0: [0] ScatteringParams, [1] transmittance tex, [2] sampler, [3] storage tex.
export const MULTI_SCATTER_LAYOUT = bindGroupLayoutSpec('atmosphere-multiscatter-bgl', [
  bufferEntry(0, GPUShaderStage.COMPUTE, 'uniform'),
  { binding: 1, visibility: GPUShaderStage.COMPUTE, texture: { sampleType: 'float' } },
  { binding: 2, visibility: GPUShaderStage.COMPUTE, sampler: { type: 'filtering' } },
  {
    binding: 3,
    visibility: GPUShaderStage.COMPUTE,
    storageTexture: { access: 'write-only', format: LUT_FORMAT },
  },
]);
