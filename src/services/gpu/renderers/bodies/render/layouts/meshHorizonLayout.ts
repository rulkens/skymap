import { bindGroupLayoutSpec } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';

// Group 2: the host's horizon atlas, read with `textureLoad` (`lib/horizonLookup.wesl`), and the
// shadow array with its comparison sampler (`lib/meshShadow.wesl`).
export const MESH_HORIZON_LAYOUT = bindGroupLayoutSpec('meshBody-horizon-bgl', [
  { binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
  {
    binding: 1,
    visibility: GPUShaderStage.FRAGMENT,
    texture: { sampleType: 'depth', viewDimension: '2d-array' },
  },
  { binding: 2, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'comparison' } },
]);
