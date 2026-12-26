/** The plan's column-map contract: dust column density on a log-polar disc-plane grid. */
export type GalaxyDustColumnMap = {
  readonly az: number;
  readonly rings: number;
  /** Disc-plane radius, 1 = the disc's outer radius. */
  readonly rMin: number;
  readonly rMax: number;
  /** Row-major `ring * az + azIdx`, mean 1 over the covered annulus. */
  readonly column: Float32Array;
  /** Same layout, non-zero where the column was measured (the database's `coverage.u8`). */
  readonly coverage?: Uint8Array;
};
