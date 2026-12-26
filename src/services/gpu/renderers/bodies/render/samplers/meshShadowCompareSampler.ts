import { MESH_SHADOW_SAMPLER } from '../../../../../../data/mesh/meshShadowMap';
import { samplerSpec } from '../../../../resources/samplerSpec';

const { label, ...descriptor } = MESH_SHADOW_SAMPLER;

/** The comparison sampler the horizon group reads the shadow array through. */
export const MESH_SHADOW_COMPARE_SAMPLER = samplerSpec(label ?? 'mesh-shadow-sampler', descriptor);
