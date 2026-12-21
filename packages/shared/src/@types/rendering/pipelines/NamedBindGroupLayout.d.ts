import type { BindGroupLayoutSpec } from './BindGroupLayoutSpec';
import type { WeslBindingKind } from './WeslBindingKind';

/**
 * A layout generated from a shader (`bindGroupLayoutOf`): the spec plus the shader's variable
 * names, so `bindGroup` takes resources by name and TS checks each against its kind. `V` is the
 * group's `bindings` type from the shader's generated declaration. `order` lists the names in
 * binding order (the order `entries` are in).
 */
export type NamedBindGroupLayout<V extends { readonly [name: string]: WeslBindingKind }> =
  BindGroupLayoutSpec & { readonly vars: V; readonly order: readonly string[] };
