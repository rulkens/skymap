/** What `createCloudShellRenderer` needs from the Layer: the slab's formats and depth convention (`SLAB_REVERSED_Z`, resolved by `resolveDepthCompare`). */
export type CloudShellRendererOptions = {
  readonly targetFormat: GPUTextureFormat;
  readonly depthFormat: GPUTextureFormat;
  readonly reversedZ: boolean;
};
