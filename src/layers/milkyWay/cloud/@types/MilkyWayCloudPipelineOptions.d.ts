/** `milkyWayCloudStarPipeline` / `milkyWayCloudDustPipeline` options: the colour target both write into. */
export type MilkyWayCloudPipelineOptions = {
  /** The HDR offscreen (`'rgba16float'`), NOT the swap chain. */
  readonly targetFormat: GPUTextureFormat;
};
