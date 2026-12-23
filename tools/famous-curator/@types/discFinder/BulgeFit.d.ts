/** A Sersic bulge plus exponential disc fitted to the radial light profile. */
export type BulgeFit = {
  /** Disc radius where the bulge stops outshining the disc (at most twice the bulge half-light radius). */
  readonly radius: number;
  /** Sersic index. */
  readonly n: number;
  /** Bulge light over all light inside radius 1. */
  readonly share: number;
};
