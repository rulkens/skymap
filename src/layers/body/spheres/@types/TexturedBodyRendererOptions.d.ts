/**
 * What `createTexturedBodyRenderer` needs from the Layer: the slab's formats and depth convention
 * (`SLAB_REVERSED_Z`, resolved by `resolveDepthCompare`), and `horizonLookupConstants` passed to
 * the fragment stage as is.
 */
export type TexturedBodyRendererOptions = {
  readonly targetFormat: GPUTextureFormat;
  readonly depthFormat: GPUTextureFormat;
  readonly reversedZ: boolean;
  readonly horizonConstants: Record<string, GPUPipelineConstantValue>;
};
