/** The two target formats the dome resample bakes in: the colour image and the occlusion mask. */
export type DomeResampleRendererOptions = {
  readonly targetFormat: GPUTextureFormat;
  readonly occlusionFormat: GPUTextureFormat;
};
