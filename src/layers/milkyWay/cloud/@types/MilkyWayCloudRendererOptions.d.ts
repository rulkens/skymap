/** `createMilkyWayCloudRenderer`'s options. */
export type MilkyWayCloudRendererOptions = {
  /** The colour-target format both pipelines write into: the HDR offscreen, not the swap chain. */
  readonly targetFormat: GPUTextureFormat;
};
