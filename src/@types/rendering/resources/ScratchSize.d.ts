/** How big a scratch is: `floats` makes a Float32Array, `u32s` a Uint32Array (ids that must not round through f32), `f64s` a Float64Array (values that must not round through f32), `bytes` an ArrayBuffer. */
export type ScratchSize =
  | { readonly floats: number }
  | { readonly u32s: number }
  | { readonly f64s: number }
  | { readonly bytes: number };
