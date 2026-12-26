/** What `createTerrainPickMarkerRenderer` needs from the Layer: the slab's formats and depth convention (`SLAB_REVERSED_Z`, resolved by `resolveDepthCompare`, never a hardcoded `'greater'`). */
export type TerrainPickMarkerRendererOptions = {
  readonly targetFormat: GPUTextureFormat;
  readonly depthFormat: GPUTextureFormat;
  readonly reversedZ: boolean;
};
