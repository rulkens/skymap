/**
 * The share of a tier's instance list one build step draws, as fractions of
 * the list. A face's spans are built in list order: the blend is additive, so
 * the face ends up bit for bit what one pass over the whole list leaves. The
 * span at `from: 0` clears the face and every later one loads it.
 */
export type FieldCacheSpan = { readonly from: number; readonly to: number };
