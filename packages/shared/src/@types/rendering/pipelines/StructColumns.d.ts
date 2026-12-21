/**
 * `V` with every leaf (a number, vector or matrix) replaced by one array holding that field for
 * all instances, `components` numbers per instance.
 */
export type StructColumns<V> = V extends number
  ? ArrayLike<number>
  : V extends readonly number[] | Float32Array
    ? ArrayLike<number>
    : V extends readonly (infer E)[]
      ? readonly StructColumns<E>[]
      : { readonly [K in keyof V]: StructColumns<V[K]> };
