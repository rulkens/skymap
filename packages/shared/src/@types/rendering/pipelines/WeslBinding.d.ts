import type { WeslBindingKind } from './WeslBindingKind';

/** One `@group @binding var` of a linked shader as `weslBindings` reads it; `visibility` is the `GPUShaderStage` flags of the entry points that use it. */
export type WeslBinding = WeslBindingKind & { readonly visibility: number };
