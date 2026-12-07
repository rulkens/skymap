import type { FieldCacheTier } from '../@types/FieldCacheTier';

/**
 * Where each tier's instance list is cut into build steps, as the ascending
 * end of every span (the last is 1). Measured, not derived: with these no
 * step of a rebuild adds more than about 3 ms to a frame at the perf poses,
 * for 78 steps a cube. The field's first eighth is cut in two because the list
 * opens with its costliest components; the DIG pass is cheap enough whole.
 */
export const FIELD_CACHE_SPAN_ENDS: Readonly<Record<FieldCacheTier, readonly number[]>> = {
  dustMap: [1 / 3, 2 / 3, 1],
  field: [1 / 16, 1 / 8, 2 / 8, 3 / 8, 4 / 8, 5 / 8, 6 / 8, 7 / 8, 1],
  dig: [1],
};
