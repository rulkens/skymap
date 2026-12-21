import { bindGroupLayoutSpec } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

const CS = GPUShaderStage.COMPUTE;

/** Every texture read here is `textureLoad` only, hence unfilterable-float. */
export const FLUID_VELOCITY_LAYOUT = bindGroupLayoutSpec('ism-map-fluid-velocity-bgl', [
  bufferEntry(0, CS, 'uniform'),
  { binding: 1, visibility: CS, texture: { sampleType: 'unfilterable-float' } },
  bufferEntry(2, CS, 'uniform'),
  bufferEntry(3, CS, 'read-only-storage'),
  { binding: 4, visibility: CS, texture: { sampleType: 'unfilterable-float' } },
  {
    binding: 5,
    visibility: CS,
    storageTexture: { access: 'write-only', format: 'rgba16float', viewDimension: '2d' },
  },
  {
    binding: 6,
    visibility: CS,
    storageTexture: { access: 'write-only', format: 'rg32float', viewDimension: '2d' },
  },
]);
