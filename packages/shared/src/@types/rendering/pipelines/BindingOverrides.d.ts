import type { BindingOverride } from './BindingOverride';
import type { WeslBindingKind } from './WeslBindingKind';

/** `bindGroupLayoutOf`'s overrides: by variable name, each typed for that variable's kind. */
export type BindingOverrides<V extends { readonly [name: string]: WeslBindingKind }> = {
  readonly [K in keyof V]?: BindingOverride<V[K]>;
};
