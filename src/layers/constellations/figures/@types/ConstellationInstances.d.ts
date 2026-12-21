/** One column per `ConstellationSegment` field (`constellations/io.wesl`), `segmentCount` long: endpoints in world Mpc (3 numbers each), apparent magnitudes (1). */
export type ConstellationInstances = {
  readonly aWorld: Float32Array;
  readonly aAppMag: Float32Array;
  readonly bWorld: Float32Array;
  readonly bAppMag: Float32Array;
  readonly segmentCount: number;
};
