/**
 * What `createSurfaceTileRenderer` needs from the Layer: the slab's formats and depth convention
 * (`SLAB_REVERSED_Z`, resolved through `resolveDepthCompare` with intent `'nearer-or-equal'`),
 * and `horizonLookupConstants` passed to the fragment stage as is.
 */
export type SurfaceTileRendererOptions = {
  readonly targetFormat: GPUTextureFormat;
  readonly depthFormat: GPUTextureFormat;
  readonly reversedZ: boolean;
  readonly horizonConstants: Record<string, GPUPipelineConstantValue>;
};
