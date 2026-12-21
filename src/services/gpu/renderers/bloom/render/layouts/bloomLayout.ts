import { bindGroupLayoutSpec } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

// Every bloom shader binds sampler@0, texture@1, uniform@2, so one layout serves them all and
// any bind group binds on any pipeline.
export const BLOOM_LAYOUT = bindGroupLayoutSpec('bloom-bgl', [
  { binding: 0, visibility: GPUShaderStage.FRAGMENT, sampler: {} },
  { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
  bufferEntry(2, GPUShaderStage.FRAGMENT, 'uniform'),
]);
