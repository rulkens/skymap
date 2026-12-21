/** 1x1 and transparent (zero-initialised, never written): what a body without a ring strip binds. */
export const RING_PLACEHOLDER_TEXTURE: Omit<GPUTextureDescriptor, 'label'> = {
  size: [1, 1, 1],
  format: 'rgba8unorm',
  usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
};
