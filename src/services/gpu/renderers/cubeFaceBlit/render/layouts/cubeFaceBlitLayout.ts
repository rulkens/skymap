import { bindGroupLayoutSpec } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

export const CUBE_FACE_BLIT_LAYOUT = bindGroupLayoutSpec('cubeFaceBlit-bgl', [
  bufferEntry(0, GPUShaderStage.FRAGMENT, 'uniform'),
  {
    binding: 1,
    visibility: GPUShaderStage.FRAGMENT,
    texture: { sampleType: 'float', viewDimension: 'cube' },
  },
  { binding: 2, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
]);
