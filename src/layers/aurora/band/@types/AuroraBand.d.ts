/**
 * The baked band on the GPU: what `createBandBaker` hands over and the renderers draw from.
 * Whoever holds it destroys its two textures and two buffers.
 */
export type AuroraBand = {
  /** Cells around, cells across, stages: the field's size. */
  readonly size: readonly [number, number, number];
  /** rgba16float: signed distance to the nearest curtain centre line and the unsigned one, km,
   *  then the cosine and sine of that line's pleat phase. */
  readonly field: GPUTexture;
  /** rgba8unorm, `BAND_FINE_CELLS` texels per cell: r the fine fluid's dye, which is the
   *  curtains' light; g that fluid's vorticity, for the preview; b how far the nearest dye is
   *  (`shaders/aurora/io.wesl` holds the encodings). */
  readonly footprint: GPUTexture;
  /** Every stage's line points, x and y as f32 in cells: stage s starts at point
   *  `s * pointCount`. For the preview's lines. */
  readonly linePoints: GPUBuffer;
  /** `BandSeed.attributes`, as uploaded. */
  readonly lineAttributes: GPUBuffer;
  readonly pointCount: number;
  /** `BandSeed.vortices`. */
  readonly vortices: Float32Array;
};
