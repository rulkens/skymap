import { bindGroupLayoutSpec } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

export const BLACK_HOLE_LENSING_LAYOUT = bindGroupLayoutSpec('black-hole-lensing-bgl', [
  bufferEntry(0, GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, 'uniform'),
  {
    // r32float is not sampler-filterable by default; 'unfilterable-float' matches the
    // fragment's textureLoad-only access.
    binding: 1,
    visibility: GPUShaderStage.FRAGMENT,
    texture: { sampleType: 'unfilterable-float' },
  },
  {
    binding: 2,
    visibility: GPUShaderStage.FRAGMENT,
    texture: { sampleType: 'float', viewDimension: 'cube' },
  },
  { binding: 3, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
]);
