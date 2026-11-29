/** The chromatin cube file (bakeChromatinCube.py writes it, `parseChromatinCube` reads it): local
 * only, like the cell GLBs, though it holds no HFseg1 data. */
export const CHROMATIN_CUBE_PATH = 'eye/cells/chromatin-cube.bin';
export const CHROMATIN_CUBE_BAKE_SCRIPT = 'packages/eye-bench/scripts/bakeChromatinCube.py';
/** 'CHRM', little-endian. */
export const CHROMATIN_CUBE_MAGIC = 0x4d524843;
export const CHROMATIN_CUBE_VERSION = 3;
/** magic, version, cube nm, chunk items, chunk count, kind count. */
export const CHROMATIN_HEADER_BYTES = 24;
export const CHROMATIN_KIND_FLOATS = 4;
/** After the kinds: the DNA's entry point, its running direction there, its exit point and
 * direction, in a nucleosome's own nm frame (4 × vec4). */
export const CHROMATIN_DNA_END_FLOATS = 16;
export const CHROMATIN_CHUNK_FLOATS = 8;
/** Mirrored in retinalCells/chromatin/item.wesl (chromatinShader.parity.test.ts). */
export const CHROMATIN_ITEM_WORDS = 10;
/** Item word 6: the previous nucleosome's item slot below this bit count, the incoming linker's
 * length in bp from CHROMATIN_LINKER_BP_SHIFT (item.wesl). */
export const CHROMATIN_PREV_BITS = 17;
/** Item word 3, bit 8: the item has an incoming linker (word 6 holds it). */
export const CHROMATIN_HAS_INCOMING = 256;
export const CHROMATIN_LINKER_BP_SHIFT = 24;
export const CHROMATIN_EMPTY_KIND = 255;
