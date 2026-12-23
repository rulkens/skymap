/** A photo (or any brightness map) as `findGalaxyDisc` reads it: y down, linear-ish brightness. */
export type DiscFinderImage = {
  readonly width: number;
  readonly height: number;
  /** Row-major brightness; the overall scale is irrelevant. */
  readonly data: Float32Array;
  /** The photo's sRGB bytes, 4 per pixel; without them the type is judged from shape alone. */
  readonly rgba?: Uint8Array | Uint8ClampedArray;
};
