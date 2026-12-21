/** How big a scratch is: `floats` makes a Float32Array, `bytes` an ArrayBuffer. */
export type ScratchSize = { readonly floats: number } | { readonly bytes: number };
