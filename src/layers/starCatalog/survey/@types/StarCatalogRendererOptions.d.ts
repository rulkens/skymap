/** `createStarCatalogRenderer`'s options. */
export type StarCatalogRendererOptions = {
  /** Leaves go to the full-res HDR target, aggregates to the low-res `star-aggregates`; both are rgba16float. */
  readonly targetFormat: GPUTextureFormat;
};
