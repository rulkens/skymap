/** What `createStellarStreamsRenderer` needs from the Layer: the colour-target format (the HDR offscreen, for both the streak and the half-res haze look). */
export type StellarStreamsRendererOptions = {
  readonly targetFormat: GPUTextureFormat;
};
