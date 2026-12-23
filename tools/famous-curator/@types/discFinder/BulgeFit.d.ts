/** A Sersic bulge plus exponential disc fitted to the radial light profile. */
export type BulgeFit = {
  /** Disc radius where the bulge stops outshining the disc (at most `re` × 2). */
  readonly radius: number;
  /** Bulge half-light radius, disc radii, and Sersic index. */
  readonly re: number;
  readonly n: number;
  /** Exponential scale length, disc radii. */
  readonly scaleLength: number;
  /** Bulge light over all light inside radius 1. */
  readonly share: number;
};
