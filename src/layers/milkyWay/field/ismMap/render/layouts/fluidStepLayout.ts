import { bindGroupLayoutSpec } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

const CS = GPUShaderStage.COMPUTE;

export const FLUID_STEP_LAYOUT = bindGroupLayoutSpec('ism-map-fluid-step-bgl', [
  bufferEntry(0, CS, 'uniform'),
  { binding: 1, visibility: CS, texture: { sampleType: 'unfilterable-float' } },
  {
    binding: 2,
    visibility: CS,
    storageTexture: { access: 'write-only', format: 'rgba16float', viewDimension: '2d' },
  },
  bufferEntry(3, CS, 'uniform'),
  { binding: 4, visibility: CS, texture: { sampleType: 'unfilterable-float' } },
  { binding: 5, visibility: CS, texture: { sampleType: 'unfilterable-float' } },
]);
