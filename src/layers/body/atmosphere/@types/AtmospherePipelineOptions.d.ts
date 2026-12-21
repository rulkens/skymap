/** What the shell and aerial pipelines are built against. */
export type AtmospherePipelineOptions = {
  readonly targetFormat: GPUTextureFormat;
  /** The device blends two sources: the MULTIPLY + ADD pair is one draw, and the ADD half is not declared. */
  readonly dualSource: boolean;
};
