/** One column per `FilamentSegment` field (`filaments/io.wesl`), `segmentCount` rows: positions in world Mpc (3 numbers each), densities 0..1 (1). */
export type FilamentSegmentColumns = {
  readonly segmentCount: number;
  readonly startPos: Float32Array;
  readonly startDensity: Float32Array;
  readonly endPos: Float32Array;
  readonly endDensity: Float32Array;
};
