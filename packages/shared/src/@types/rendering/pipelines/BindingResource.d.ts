import type { WeslBindingKind } from './WeslBindingKind';

/** What `bindGroup` accepts for a binding of kind `B`: a buffer kind takes a buffer or a slice, a texture kind a texture (its default view) or a view. */
export type BindingResource<B extends WeslBindingKindKind> = B extends {
  kind: 'uniform' | 'storage';
}
  ? GPUBuffer | GPUBufferBinding
  : B extends { kind: 'texture' | 'storageTexture' }
    ? GPUTexture | GPUTextureView
    : B extends { kind: 'sampler' }
      ? GPUSampler
      : GPUExternalTexture;
