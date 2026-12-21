import { bindGroupLayoutSpec } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

const CS = GPUShaderStage.COMPUTE;

export const PLACE_DUST_LAYOUT = bindGroupLayoutSpec('ism-map-place-dust-bgl', [
  bufferEntry(0, CS, 'uniform'),
  bufferEntry(1, CS, 'read-only-storage'),
  bufferEntry(2, CS, 'read-only-storage'),
  { binding: 3, visibility: CS, texture: { sampleType: 'unfilterable-float' } },
  { binding: 4, visibility: CS, texture: { sampleType: 'unfilterable-float' } },
  bufferEntry(5, CS, 'storage'),
  bufferEntry(6, CS, 'storage'),
]);
