/**
 * A struct layout flattened to parallel arrays, one entry per numeric leaf, so a write walks
 * integers only. Built once per layout by `compileStructWriter`.
 */
export type StructWriterOps = {
  readonly count: number;
  /** 0..2 scalar f32/i32/u32, 3..5 vecN of f32/i32/u32, 6 matCxR of f32. */
  readonly kind: Int32Array;
  /** Word (4-byte) offset from the struct start. */
  readonly word: Int32Array;
  /** Lanes of a vec, columns of a mat; 1 for a scalar. */
  readonly lanes: Int32Array;
  /** Rows of a mat. */
  readonly rows: Int32Array;
  /** Words between columns of a mat. */
  readonly colWords: Int32Array;
  /** Keys leading to the leaf in the values object (array indices as numbers). */
  readonly path: readonly (readonly (string | number)[])[];
  /** Words per struct element (array stride when written as instances). */
  readonly strideWords: number;
};
