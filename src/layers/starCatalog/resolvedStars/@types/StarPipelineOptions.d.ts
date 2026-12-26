/** `starPipeline`'s options: the foreground target's formats and its slab's depth convention. */
export type StarPipelineOptions = {
  readonly targetFormat: GPUTextureFormat;
  readonly depthFormat: GPUTextureFormat;
  /** The slab's depth convention (single-sourced in `SLAB_REVERSED_Z`): `true` is reversed-Z greater-wins. */
  readonly reversedZ: boolean;
};
