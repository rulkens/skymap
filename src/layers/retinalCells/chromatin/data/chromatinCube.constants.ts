/** The chromatin cube file (bakeChromatinCube.py writes it, `parseChromatinCube` reads it): local
 * only, like the cell GLBs, though it holds no HFseg1 data. */
export const CHROMATIN_CUBE_PATH = 'eye/cells/chromatin-cube.bin';
export const CHROMATIN_CUBE_BAKE_SCRIPT = 'packages/eye-bench/scripts/bakeChromatinCube.py';
/** 'CHRM', little-endian. */
export const CHROMATIN_CUBE_MAGIC = 0x4d524843;
export const CHROMATIN_CUBE_VERSION = 2;
/** magic, version, cube nm, chunk items, chunk count, kind count. */
export const CHROMATIN_HEADER_BYTES = 24;
export const CHROMATIN_KIND_FLOATS = 4;
export const CHROMATIN_CHUNK_FLOATS = 8;
/** Mirrored in retinalCells/chromatin/item.wesl (chromatinShader.parity.test.ts). */
export const CHROMATIN_ITEM_WORDS = 12;
export const CHROMATIN_EMPTY_KIND = 255;
