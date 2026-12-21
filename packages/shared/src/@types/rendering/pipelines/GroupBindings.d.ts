import type { WeslBindingKind } from './WeslBindingKind';

/**
 * The `bindings` of group `G`, merged over every shader of `T` (one shader or an array) that
 * has it: the vertex and fragment modules of one pipeline each declare the variables they use,
 * under the same names.
 */
export type GroupBindings<T, G extends number> = (
  (T extends readonly (infer E)[] ? E : T) extends infer S
    ? S extends { readonly bindings: infer B }
      ? G extends keyof B
        ? (x: B[G]) => void
        : never
      : never
    : never
) extends (x: infer I) => void
  ? I extends { readonly [name: string]: WeslBindingKind }
    ? I
    : never
  : never;
