/** The eye's uniform struct (eye/io.wesl `EyeUniforms`), which the cell's shaders read through
 * the eye's light: its size and the float offsets of the fields the cell writes; every other field
 * stays zero (no iris, no end fade, a crisp cut). Pinned by writeCellUniforms.parity.test.ts. */
export const EYE_UNIFORMS_BYTES = 544;
export const VIEW_PROJ_FLOATS = 0;
export const CAMERA_POS_FLOATS = 16;
export const ENV_LIGHT_FLOATS = 88;
export const ENV_IRRADIANCE_FLOATS = 92;
export const CLIP_PLANE_FLOATS = 128;

/** The cell's own placement group (eyeBench/cell/io.wesl `CellPlacement`): its size and float
 * offsets, a mat3x3's columns padded to four floats each. Pinned by cellPlacement.parity.test.ts. */
export const CELL_PLACEMENT_BYTES = 176;
export const CLIP_FROM_CELL_FLOATS = 0;
export const EYE_FROM_CELL_FLOATS = 16;
export const NORMAL_FROM_CELL_FLOATS = 32;
