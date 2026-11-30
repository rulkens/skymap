/** The chromatin's GPU records (retinalCells/chromatin/io.wesl), float offsets; pinned by
 * chromatinShader.parity.test.ts. `ChromatinTile`, one per drawn tile, in a storage array: */
export const CHROMATIN_TILE_BYTES = 240;
export const CLIP_FROM_TILE_FLOATS = 0;
export const EYE_FROM_TILE_FLOATS = 16;
export const MASK_FROM_TILE_FLOATS = 32;
export const CAMERA_NM_FLOATS = 48;
export const EMPTY_NM_FLOATS = 52;
/** `ChromatinFrame`, the uniform the cube and the level of detail set once, and the approach fade
 * (`REVEAL_FLOATS`) each frame it changes: */
export const CHROMATIN_FRAME_BYTES = 160;
export const KINDS_FLOATS = 0;
export const CHUNK_COUNT_FLOATS = 16;
export const FULL_DETAIL_NM_FLOATS = 17;
export const GROWTH_CAP_FLOATS = 18;
export const SEEN_DEPTH_NM_FLOATS = 19;
export const REVEAL_FLOATS = 20;
/** The cube's DNA ends (`ChromatinCube.dnaEnds`), set once. */
export const DNA_ENDS_FLOATS = 24;
