import { bindGroupLayoutSpec } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

const CS = GPUShaderStage.COMPUTE;

/** The tensor kernel (grid uniform) and both tensor blurs (sigma uniform) bind the same shape. */
export const TENSOR_LAYOUT = bindGroupLayoutSpec('ism-map-orientation-tensor-bgl', [
  { binding: 0, visibility: CS, texture: { sampleType: 'unfilterable-float' } },
  {
    binding: 1,
    visibility: CS,
    storageTexture: { access: 'write-only', format: 'rgba16float', viewDimension: '2d' },
  },
  bufferEntry(2, CS, 'uniform'),
]);
