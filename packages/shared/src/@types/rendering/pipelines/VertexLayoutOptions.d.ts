/**
 * What WGSL cannot say about a buffer. `fields` picks the inputs this buffer carries (the default
 * is every input of the entry point); `overrides` names a format for an input whose type does not
 * fix one (`unorm8x4` for a `vec4<f32>` colour), each with a `//` reason.
 */
export type VertexLayoutOptions<Fields extends string> = {
  readonly stepMode: GPUVertexStepMode;
  readonly fields?: readonly Fields[];
  readonly overrides?: { readonly [K in NoInfer<Fields>]?: GPUVertexFormat };
};
