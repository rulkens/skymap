/**
 * `meshBodyPipeline`'s options: the HDR colour format and the foreground slab's depth format.
 * `reversedZ` selects that slab's depth convention (single-sourced in `SLAB_REVERSED_Z`).
 */
export type MeshBodyPipelineOptions = {
  readonly targetFormat: GPUTextureFormat;
  readonly depthFormat: GPUTextureFormat;
  readonly reversedZ: boolean;
};
