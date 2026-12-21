import type { WeslVertexInput } from './WeslVertexInput';

/** A linked shader's vertex entry points: entry name, then input name, in location order. */
export type WeslVertexInputs = {
  readonly [entry: string]: { readonly [name: string]: WeslVertexInput };
};
