import { samplerSpec } from '../../../../../services/gpu/resources/samplerSpec';

// `repeat` on u wraps the duplicated seam column; `clamp-to-edge` on v avoids sampling past the poles.
export const CLOUD_SHELL_MAP_SAMPLER = samplerSpec('cloudShell-sampler', {
  magFilter: 'linear',
  minFilter: 'linear',
  mipmapFilter: 'linear',
  addressModeU: 'repeat',
  addressModeV: 'clamp-to-edge',
});
