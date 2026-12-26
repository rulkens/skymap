/** `createMeshBodyRenderer`'s options: the foreground:0 row's formats and depth convention. */
export type MeshBodyRendererOptions = {
  readonly targetFormat: GPUTextureFormat;
  readonly depthFormat: GPUTextureFormat;
  readonly reversedZ: boolean;
};
