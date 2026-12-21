/** What `createFilamentRenderer` needs from the Layer: the colour-target format (the HDR offscreen, so the additive ridges accumulate with the points and tone-map with them). */
export type FilamentRendererOptions = {
  readonly targetFormat: GPUTextureFormat;
};
