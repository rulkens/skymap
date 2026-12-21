import { bindGroupLayoutSpec } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';

// The mask variant's whole group(1) (`lib/occlusionMask.wesl`) is one 32-bit float texture read
// by `textureLoad`, in the vertex stage for the verdict and the fragment for coverage.
export const LABEL_OCCLUSION_MASK_LAYOUT = bindGroupLayoutSpec('label-occlusion-mask-bgl', [
  {
    binding: 0,
    visibility: GPUShaderStage.FRAGMENT | GPUShaderStage.VERTEX,
    texture: { sampleType: 'unfilterable-float' },
  },
]);
