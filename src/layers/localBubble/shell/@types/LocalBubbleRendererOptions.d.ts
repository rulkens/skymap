/** What `createLocalBubbleRenderer` needs from the Layer: the colour-target format (the HDR offscreen, never the swap chain). */
export type LocalBubbleRendererOptions = {
  readonly targetFormat: GPUTextureFormat;
};
