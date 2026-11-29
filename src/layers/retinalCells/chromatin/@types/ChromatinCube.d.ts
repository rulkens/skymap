/** The chromatin cube the bench tiles through a nucleus (bakeChromatinCube.py, `parseChromatinCube`):
 * nucleosomes and machines in nm round the cube's centre, in Morton-ordered chunks whose items are
 * shuffled, so any prefix of a chunk is a fair sample of it. Views into the file's bytes. */
export type ChromatinCube = {
  readonly cubeNm: number;
  readonly chunkItems: number;
  readonly chunkCount: number;
  /** Per kind (nucleosome, cohesin, CTCF, Pol II) its half extents, nm: `a, b, c, 0`. */
  readonly kinds: Float32Array;
  /** Where the DNA enters a nucleosome and its running direction there, then where it leaves and
   * its direction, each `x, y, z, 0` in the nucleosome's own nm frame. */
  readonly dnaEnds: Float32Array;
  /** Per chunk `min x, y, z, thinning offset in [0, 1), max x, y, z, 0`, nm round the centre. */
  readonly chunks: Float32Array;
  /** Per item `CHROMATIN_ITEM_WORDS` words: centre (f32 ×3); kind (bits 0-7), incoming-linker
   * flag (bit 8) and near volume fraction (bits 16-23); quaternion (snorm16 ×4); the previous
   * nucleosome's item slot and the incoming linker's bp (`CHROMATIN_PREV_BITS`); the far shape's
   * quaternion (snorm16 ×4); its middle and short axis over its long one and the packing fraction
   * (unorm8 ×3). Fractions are unorm8 over 0-0.6. */
  readonly items: Uint32Array;
};
