import { samplerSpec } from '../../../../resources/samplerSpec';

export const LABEL3D_ATLAS_SAMPLER = samplerSpec('label3d-sampler', {
  magFilter: 'linear',
  minFilter: 'linear',
  addressModeU: 'clamp-to-edge',
  addressModeV: 'clamp-to-edge',
});
