/** The chromatin cube the bench tiles through a nucleus (bakeChromatinCube.py, `parseChromatinCube`):
 * nucleosomes and machines in nm round the cube's centre, in Morton-ordered chunks whose items are
 * shuffled, so any prefix of a chunk is a fair sample of it. Views into the file's bytes. */
export type ChromatinCube = {
  readonly cubeNm: number;
  readonly chunkItems: number;
  readonly chunkCount: number;
  /** Per kind (nucleosome, cohesin, CTCF, Pol II) its half extents, nm: `a, b, c, 0`. */
  readonly kinds: Float32Array;
  /** Per chunk `min x, y, z, thinning offset in [0, 1), max x, y, z, 0`, nm round the centre. */
  readonly chunks: Float32Array;
  /** Per item `CHROMATIN_ITEM_WORDS` words: centre (f32 ×3), kind and linker flag, quaternion
   * (snorm16 ×4), its outgoing linker's ends from the centre (f16 ×6). */
  readonly items: Uint32Array;
};
