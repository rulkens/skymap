import type { MergedGroups } from './MergedGroups';
import type { WeslBindingKind } from './WeslBindingKind';

/**
 * The `bindings` of group `G`, merged over every shader of `T` (one shader or an array) that
 * has it: the vertex and fragment modules of one pipeline each declare the variables they use,
 * under the same names. One flat object, so a variable both stages use shows once.
 */
export type GroupBindings<T, G extends number> = {
  [K in keyof MergedGroups<T extends readonly unknown[] ? T : [T], G>]: MergedGroups<
    T extends readonly unknown[] ? T : [T],
    G
  >[K];
} extends infer M extends { readonly [name: string]: WeslBindingKind }
  ? M
  : never;
