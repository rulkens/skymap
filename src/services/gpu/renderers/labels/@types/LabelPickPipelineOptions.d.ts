/**
 * `labelPickPipeline`'s options. `depthFormat` is the slab's pick-target depth format
 * (`depth24plus` on COSMO, `depth32float` on NEAR0); `reversedZ` is its depth convention, which
 * selects both the compare direction and the shader's forced-depth entry point so the band and
 * the test cannot point at opposite ends.
 */
export type LabelPickPipelineOptions = {
  readonly depthFormat: GPUTextureFormat;
  readonly reversedZ: boolean;
};
