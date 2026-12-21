import { bindGroupLayoutSpec } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

const CS = GPUShaderStage.COMPUTE;

/** Field blur along azimuth also reads the dust-pedestal uniform (binding 3); the ring pass never touches it. */
export const FIELD_BLUR_AZIMUTH_LAYOUT = bindGroupLayoutSpec('ism-map-orientation-field-az-bgl', [
  { binding: 0, visibility: CS, texture: { sampleType: 'unfilterable-float' } },
  {
    binding: 1,
    visibility: CS,
    storageTexture: { access: 'write-only', format: 'r32float', viewDimension: '2d' },
  },
  bufferEntry(2, CS, 'uniform'),
  bufferEntry(3, CS, 'uniform'),
]);
