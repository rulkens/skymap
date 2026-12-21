/** `starCatalogPipeline`'s options. */
export type StarCatalogPipelineOptions = {
  readonly label: string;
  /** `fs` knees the summed colour; `fsLinear` leaves it for the upsample pass to knee. */
  readonly entryPoint: 'fs' | 'fsLinear';
  readonly targetFormat: GPUTextureFormat;
};
