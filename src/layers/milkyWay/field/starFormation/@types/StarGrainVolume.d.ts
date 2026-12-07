/** The young stars' grain volume: sampled through `texture` and `sampler`, refilled in place by `bake`. */
export type StarGrainVolume = {
  readonly texture: GPUTexture;
  readonly sampler: GPUSampler;
  /** Refills every mip level for this contrast exponent; each level's mean is 1. */
  bake(contrast: number): void;
  destroy(): void;
};
