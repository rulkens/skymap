/** What `createConstellationRenderer` needs from the Layer: the colour-target format (the HDR offscreen, so additive lines share the stars' float buffer and tone-map). */
export type ConstellationRendererOptions = {
  readonly targetFormat: GPUTextureFormat;
};
