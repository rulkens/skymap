import { MESH_SHADOW_SAMPLER } from '../../../../../../data/mesh/meshShadowMap';
import { samplerSpec } from '../../../../../../services/gpu/resources/samplerSpec';

const { label, ...descriptor } = MESH_SHADOW_SAMPLER;

/** The rover's own shadow descriptor, so ground and rover penumbrae agree. */
export const SURFACE_TILE_MESH_SHADOW_SAMPLER = samplerSpec(
  label ?? 'surface-tile-mesh-shadow-sampler',
  descriptor,
);
