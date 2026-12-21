/** A slot's bind group with the two views it was built over, so a rebound view invalidates it. */
export type TexturedDiskBindGroupEntry = {
  atlas: GPUTextureView;
  hiRes: GPUTextureView;
  group: GPUBindGroup;
};
