/** One column per `OrbitInstance` field (`orbitTrail/io.wesl`), `MAX_ORBIT_TRAILS` records long; `writeOrbitTrailRecord` fills them, `writeVertices` packs them. */
export type OrbitTrailColumns = {
  readonly ginv0: Float32Array;
  readonly ginv1: Float32Array;
  readonly ginv2: Float32Array;
  readonly params: Float32Array;
  readonly phase: Float32Array;
  readonly cc: Float32Array;
  readonly ac: Float32Array;
  readonly bc: Float32Array;
  readonly arc: Float32Array;
  readonly occCentre: Float32Array;
  readonly occMajor: Float32Array;
  readonly occMinor: Float32Array;
};
