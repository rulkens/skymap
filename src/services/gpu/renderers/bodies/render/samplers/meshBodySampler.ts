import { samplerSpec } from '../../../../resources/samplerSpec';

/** The material maps' sampler (group 1): trilinear, repeating like the baked glTF UVs. */
export const MESH_BODY_SAMPLER = samplerSpec('meshBody-sampler', {
  magFilter: 'linear',
  minFilter: 'linear',
  mipmapFilter: 'linear',
  addressModeU: 'repeat',
  addressModeV: 'repeat',
});
