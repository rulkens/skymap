import { bindGroupLayoutSpec } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';

const CS = GPUShaderStage.COMPUTE;

export const COHERENCE_LAYOUT = bindGroupLayoutSpec('ism-map-orientation-coherence-bgl', [
  { binding: 0, visibility: CS, texture: { sampleType: 'unfilterable-float' } },
  {
    binding: 1,
    visibility: CS,
    storageTexture: { access: 'write-only', format: 'rgba16float', viewDimension: '2d' },
  },
]);
