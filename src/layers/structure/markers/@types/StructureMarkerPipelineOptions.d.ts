/** The colour-target format the halo and ring pipelines write into (the HDR offscreen, never the swap chain). */
export type StructureMarkerPipelineOptions = {
  readonly targetFormat: GPUTextureFormat;
};
