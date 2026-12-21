/** What `cachedBindGroup` binds: a buffer (or a sized slice of one), a texture (its default view), a view or a sampler. */
export type BindableResource =
  | GPUBuffer
  | GPUBufferBinding
  | GPUTexture
  | GPUTextureView
  | GPUSampler;
