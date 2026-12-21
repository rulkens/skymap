import { bindGroupLayoutSpec } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';
import { LUT_FORMAT } from '../../data/lutFormat.constants';

// group 0: [0] ScatteringParams, [1] SkyViewParams, [2] transmittance tex,
//          [3] multiScatter tex, [4] sampler, [5] storage tex.
export const SKY_VIEW_LAYOUT = bindGroupLayoutSpec('atmosphere-skyview-bgl', [
  bufferEntry(0, GPUShaderStage.COMPUTE, 'uniform'),
  bufferEntry(1, GPUShaderStage.COMPUTE, 'uniform'),
  { binding: 2, visibility: GPUShaderStage.COMPUTE, texture: { sampleType: 'float' } },
  { binding: 3, visibility: GPUShaderStage.COMPUTE, texture: { sampleType: 'float' } },
  { binding: 4, visibility: GPUShaderStage.COMPUTE, sampler: { type: 'filtering' } },
  {
    binding: 5,
    visibility: GPUShaderStage.COMPUTE,
    storageTexture: { access: 'write-only', format: LUT_FORMAT },
  },
]);
