/** The see-through window's uniform struct (eye/tissueWindow.wesl `EyeTissueWindow`), its own
 *  buffer beside `EyeUniforms`: the size, the most path points it holds and the float offsets
 *  `writeTissueWindow` packs. Pinned by writeTissueWindow.parity.test.ts. */
export const TISSUE_WINDOW_BYTES = 304;
export const TISSUE_WINDOW_MAX_POINTS = 8;
export const TISSUE_WINDOW_LOOK_FLOATS = 0;
export const TISSUE_WINDOW_REACH_FLOATS = 4;
export const TISSUE_WINDOW_BOUNDS_FLOATS = 8;
export const TISSUE_WINDOW_PATH_FLOATS = 12;
export const TISSUE_WINDOW_SEGMENTS_FLOATS = 44;
