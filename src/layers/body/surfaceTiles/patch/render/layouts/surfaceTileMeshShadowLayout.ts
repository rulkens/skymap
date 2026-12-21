import { bindGroupLayoutSpec } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { MESH_SHADOW_CASTERS_BYTES } from '../../../../../../data/mesh/meshShadowCastersLayout';

/** Group 1: the site bodies' sun shadows on this ground (`lib/meshShadow.wesl`). */
export const SURFACE_TILE_MESH_SHADOW_LAYOUT = bindGroupLayoutSpec('surface-tile-mesh-shadow-bgl', [
  {
    binding: 0,
    visibility: GPUShaderStage.FRAGMENT,
    buffer: { type: 'uniform', minBindingSize: MESH_SHADOW_CASTERS_BYTES },
  },
  {
    binding: 1,
    visibility: GPUShaderStage.FRAGMENT,
    texture: { sampleType: 'depth', viewDimension: '2d-array' },
  },
  { binding: 2, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'comparison' } },
]);
