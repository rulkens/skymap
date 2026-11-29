/** A mesh's connected pieces by shared vertices (`meshComponents`): one mitochondrion, one axon. */
export type MeshComponents = {
  readonly count: number;
  /** Each vertex's piece, 0 to count − 1, numbered in order of the pieces' first vertex. */
  readonly ofVertex: Uint32Array;
};
