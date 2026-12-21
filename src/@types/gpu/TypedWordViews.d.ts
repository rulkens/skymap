/** The same bytes seen as f32, i32 and u32, so one write loop serves every scalar kind. */
export type TypedWordViews = {
  readonly f32: Float32Array;
  readonly i32: Int32Array;
  readonly u32: Uint32Array;
};
