import { bindGroupLayoutSpec } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

const CS = GPUShaderStage.COMPUTE;

export const CARTESIAN_BAKE_LAYOUT = bindGroupLayoutSpec('ism-map-cartesian-bake-bgl', [
  { binding: 0, visibility: CS, texture: { sampleType: 'float' } },
  { binding: 1, visibility: CS, texture: { sampleType: 'float' } },
  { binding: 2, visibility: CS, sampler: { type: 'filtering' } },
  bufferEntry(3, CS, 'uniform'),
  {
    binding: 4,
    visibility: CS,
    storageTexture: { access: 'write-only', format: 'rgba16float', viewDimension: '2d' },
  },
]);
