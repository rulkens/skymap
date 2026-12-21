/** What `cachedBindGroup` binds: a buffer (or a sized slice of one), a texture (its default view), a view, a sampler or an external texture. */
export type BindableResource =
  | GPUBuffer
  | GPUBufferBinding
  | GPUTexture
  | GPUTextureView
  | GPUSampler
  | GPUExternalTexture;
