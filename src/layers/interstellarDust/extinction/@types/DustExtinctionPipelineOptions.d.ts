/** `dustExtinctionPipeline`'s options. */
export type DustExtinctionPipelineOptions = {
  /** 0 base only, 1 steady region, 2 fading region (the shader's REGION override). */
  readonly region: 0 | 1 | 2;
};
