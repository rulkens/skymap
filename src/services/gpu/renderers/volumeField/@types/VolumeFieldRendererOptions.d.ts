/** What `createVolumeFieldRenderer` and `createVolumeLevelsRenderer` are built from. */
export type VolumeFieldRendererOptions = {
  /** The colour format the march writes into: the HDR offscreen, never the swap format. */
  readonly targetFormat: GPUTextureFormat;
};
