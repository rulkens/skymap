/** Cube edge in texels: 4 per cell of `starGrainBake.wesl`'s 32-cell lattice. */
export const STAR_GRAIN_SIZE = 128;

/** Down to one texel, the volume's mean. */
export const STAR_GRAIN_MIP_LEVELS = Math.log2(STAR_GRAIN_SIZE) + 1;

/** `starGrainBake.wesl` and `starGrainMips.wesl` both declare `@workgroup_size(4, 4, 4)`. */
export const STAR_GRAIN_WORKGROUP_SIZE = 4;

/** The one key the star-grain resources live under: a keyed set so boot allocates none. */
export const STAR_GRAIN_KEY = 'grain';

/** The packed rows' pitch: a buffer-to-texture copy wants every row on a 256-byte boundary, whatever the level's width. */
export const STAR_GRAIN_ROW_BYTES = 256;

/** Bytes of each level's packed rows, finest first. */
export const STAR_GRAIN_LEVEL_BYTES: readonly number[] = Array.from(
  { length: STAR_GRAIN_MIP_LEVELS },
  (_, mip) => (STAR_GRAIN_SIZE >> mip) ** 2 * STAR_GRAIN_ROW_BYTES,
);

/** Where each level's rows start in the packed buffer; the last entry is its size. */
export const STAR_GRAIN_LEVEL_OFFSETS: readonly number[] = STAR_GRAIN_LEVEL_BYTES.reduce(
  (offsets, bytes) => [...offsets, offsets[offsets.length - 1]! + bytes],
  [0],
);
