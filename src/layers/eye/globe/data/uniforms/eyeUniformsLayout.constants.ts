/** The eye's uniform struct (eye/io.wesl `EyeUniforms`), which the eye renderer and the cells
 *  (lit by the eye's light) both pack: its size and the float offsets of its fields. Pinned by
 *  eyeUniformsLayout.parity.test.ts and the bench's writeCellUniforms.parity.test.ts. */
export const EYE_UNIFORMS_BYTES = 544;
export const VIEW_PROJ_OFFSET_FLOATS = 0;
export const CAMERA_POS_OFFSET_FLOATS = 16;
export const END_FADE_OFFSET_FLOATS = 19;
export const IRIS_MARGIN_OFFSET_FLOATS = 20;
export const LENS_FRONT_OFFSET_FLOATS = 22;
export const PUPIL_OFFSET_FLOATS = 24;
export const IRIS_SEGMENTS_OFFSET_FLOATS = 28;
export const FLOATS_PER_SEGMENT = 4;
export const ENV_LIGHT_OFFSET_FLOATS = 88;
export const ENV_IRRADIANCE_OFFSET_FLOATS = 92;
export const CLIP_PLANE_OFFSET_FLOATS = 128;
export const CUT_EDGE_OFFSET_FLOATS = 132;
