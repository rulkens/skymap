import { bindGroupLayoutSpec } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';

// The masks are a 32-bit float texture: unfilterable, read by `textureLoad` alone.
export const DOME_RESAMPLE_OCCLUSION_LAYOUT = bindGroupLayoutSpec('domeResample-occlusion-bgl', [
  {
    binding: 0,
    visibility: GPUShaderStage.FRAGMENT,
    texture: { sampleType: 'unfilterable-float', viewDimension: '2d-array' },
  },
]);
