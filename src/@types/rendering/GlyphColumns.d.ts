/** One column per glyph-instance field (`labels/io.wesl` `VsIn`), `glyphCapacity` rows: `localOffset` and `localSize` 2 numbers a row, `uvRect` 4, the two indices 1. */
export type GlyphColumns = {
  readonly localOffset: Float32Array;
  readonly localSize: Float32Array;
  readonly uvRect: Float32Array;
  readonly labelIndex: Uint32Array;
  readonly fontIndex: Uint32Array;
};
