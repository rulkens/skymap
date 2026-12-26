/** The light around one circle of the deprojected disc. */
export type DiscRing = {
  /** Disc radii. */
  readonly radius: number;
  readonly median: number;
  readonly mean: number;
  /** `samples[k]` at disc-plane angle `2πk / samples.length`. */
  readonly samples: Float64Array;
  /** Fourier mode m = 1..4: amplitude over the mean, and its crest angle in (-π/m, π/m]. */
  readonly amplitude: readonly number[];
  readonly phase: readonly number[];
};
