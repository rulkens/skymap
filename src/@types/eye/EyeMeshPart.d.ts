/** One surface of the eye model, in millimetres in the eye frame (+z out, apex at the origin). */
export type EyeMeshPart = {
  /** xyz per vertex. */
  readonly positions: Float32Array;
  /** Unit xyz per vertex, outward. */
  readonly normals: Float32Array;
  /** Counter-clockwise triangles seen from outside. */
  readonly indices: Uint32Array;
};
