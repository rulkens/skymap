import type { WeslBindingKind } from './WeslBindingKind';

/** What a layout entry needs that WGSL cannot say, for a binding of kind `B`. Each use carries a `//` reason. */
export type BindingOverride<B extends WeslBindingKindKind> = {
  /** Extra stages (`GPUShaderStage` flags) when pipelines with different shaders share this layout. */
  readonly visibility?: number;
} & (B extends { kind: 'texture' }
  ? { readonly sampleType?: GPUTextureSampleType }
  : B extends { kind: 'sampler' }
    ? { readonly type?: GPUSamplerBindingType }
    : B extends { kind: 'uniform' | 'storage' }
      ? { readonly hasDynamicOffset?: boolean }
      : unknown);
