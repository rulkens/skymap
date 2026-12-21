/** The bind group `bodyMapBindGroup` last built, with what it was built from. */
export type BodyMapBindGroupCache = {
  readonly uniforms: GPUBuffer;
  readonly textures: readonly GPUTexture[];
  readonly group: GPUBindGroup;
};
