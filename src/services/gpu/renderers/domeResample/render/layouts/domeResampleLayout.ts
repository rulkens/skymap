import { bindGroupLayoutSpec } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';

export const DOME_RESAMPLE_LAYOUT = bindGroupLayoutSpec('domeResample-bgl', [
  {
    binding: 0,
    visibility: GPUShaderStage.FRAGMENT,
    texture: { sampleType: 'float', viewDimension: '2d-array' },
  },
  { binding: 1, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
]);
