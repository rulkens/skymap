import { bindGroupLayoutSpec } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

const CS = GPUShaderStage.COMPUTE;

export const FIELD_BLUR_RING_LAYOUT = bindGroupLayoutSpec('ism-map-orientation-field-ring-bgl', [
  { binding: 0, visibility: CS, texture: { sampleType: 'unfilterable-float' } },
  {
    binding: 1,
    visibility: CS,
    storageTexture: { access: 'write-only', format: 'r32float', viewDimension: '2d' },
  },
  bufferEntry(2, CS, 'uniform'),
]);
