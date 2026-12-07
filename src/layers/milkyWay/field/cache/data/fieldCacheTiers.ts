import type { FieldCacheTier } from '../@types/FieldCacheTier';

/** In build order: a face's dust first, because its field and dig passes read that face's transmit. */
export const FIELD_CACHE_TIERS: readonly FieldCacheTier[] = ['dustMap', 'field', 'dig'];
