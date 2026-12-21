import type { WeslBindingKind } from './WeslBindingKind';

/**
 * One `@group @binding var` of a linked shader as `weslBindings` reads it; `visibility` is the
 * `GPUShaderStage` flags of the entry points that use it and `entries` those entry points by
 * name, each with its stage (the generated declarations keep only the names).
 */
export type WeslBinding = WeslBindingKind & {
  readonly visibility: number;
  readonly entries: { readonly [entry: string]: number };
};
