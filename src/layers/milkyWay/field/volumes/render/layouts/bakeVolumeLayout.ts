import { bindGroupLayoutSpec } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';

/** All three bake shaders write one rgba8unorm 3D volume at binding 0. */
export const BAKE_VOLUME_LAYOUT = bindGroupLayoutSpec('bake-volume-bgl', [
  {
    binding: 0,
    visibility: GPUShaderStage.COMPUTE,
    storageTexture: { access: 'write-only', format: 'rgba8unorm', viewDimension: '3d' },
  },
]);
