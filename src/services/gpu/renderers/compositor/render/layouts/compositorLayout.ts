import { bindGroupLayoutSpec } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

export const COMPOSITOR_LAYOUT = bindGroupLayoutSpec('compositor-bgl', [
  { binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
  { binding: 1, visibility: GPUShaderStage.FRAGMENT, sampler: {} },
  bufferEntry(2, GPUShaderStage.FRAGMENT, 'uniform'),
  { binding: 3, visibility: GPUShaderStage.FRAGMENT, sampler: {} },
]);
