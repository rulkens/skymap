/** The eye's uniform struct (eye/io.wesl `EyeUniforms`), which the cell's shaders read through
 * the eye's light: its size and the float offsets of the fields the cell writes; every other field
 * stays zero (no iris, no end fade, a crisp cut). Pinned by cellUniforms.parity.test.ts. */
export const EYE_UNIFORMS_BYTES = 544;
export const VIEW_PROJ_FLOATS = 0;
export const CAMERA_POS_FLOATS = 16;
export const ENV_LIGHT_FLOATS = 88;
export const ENV_IRRADIANCE_FLOATS = 92;
export const CLIP_PLANE_FLOATS = 128;
