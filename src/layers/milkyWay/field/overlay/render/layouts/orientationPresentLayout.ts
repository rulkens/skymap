import { bindGroupLayoutSpec } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

const FS = GPUShaderStage.FRAGMENT;

export const ORIENTATION_PRESENT_LAYOUT = bindGroupLayoutSpec('ism-map-orientation-present-bgl', [
  bufferEntry(0, FS, 'uniform'),
  { binding: 1, visibility: FS, texture: { sampleType: 'float' } },
  { binding: 2, visibility: FS, sampler: { type: 'filtering' } },
  bufferEntry(3, FS, 'uniform'),
]);
