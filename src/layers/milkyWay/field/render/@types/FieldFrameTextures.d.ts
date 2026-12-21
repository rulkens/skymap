/** The textures a field draw binds that the field renderer does not own: this view's dust targets, the baked noise volumes and the ISM's cartesian bake. */
export type FieldFrameTextures = {
  readonly dustMap: GPUTextureView;
  readonly dustTransmit: GPUTextureView;
  readonly cartesian: GPUTexture;
  readonly dustNoise: GPUTexture;
  readonly warpNoise: GPUTexture;
  readonly starGrain: GPUTexture;
};
