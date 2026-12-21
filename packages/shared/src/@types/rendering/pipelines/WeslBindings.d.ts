import type { WeslBinding } from './WeslBinding';

/** A linked shader's bindings: group number, then WGSL variable name. */
export type WeslBindings = {
  readonly [group: number]: { readonly [name: string]: WeslBinding };
};
