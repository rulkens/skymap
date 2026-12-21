import { samplerSpec } from '../../../../../services/gpu/resources/samplerSpec';

/** A plain filtering sampler: the UV it is fed is always inside [0,1], so no wrap mode matters. rgba16float is filterable in WebGPU core. */
export const DUST_MAP_SAMPLER = samplerSpec('galaxy:dustMapSampler', {
  magFilter: 'linear',
  minFilter: 'linear',
});
