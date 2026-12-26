/** `volumeMarchPipeline`'s options: `region` is the REGION override (0 compiled out, 1 steady, 2 fading). */
export type VolumeMarchPipelineOptions = {
  readonly targetFormat: GPUTextureFormat;
  readonly region: 0 | 1 | 2;
  /** The LEVELS debug view. */
  readonly levels: boolean;
};
