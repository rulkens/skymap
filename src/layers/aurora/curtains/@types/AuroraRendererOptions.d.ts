/** What `createAuroraRenderer` needs from the Layer. */
export type AuroraRendererOptions = {
  readonly targetFormat: GPUTextureFormat;
  /** The forecast grid's bytes, OVAL_GRID_WIDTH by OVAL_GRID_HEIGHT. */
  readonly oval: Uint8Array<ArrayBuffer>;
  /** `OvalBandTable.table`: that grid reduced to the band table. */
  readonly bandTable: Float32Array<ArrayBuffer>;
};
