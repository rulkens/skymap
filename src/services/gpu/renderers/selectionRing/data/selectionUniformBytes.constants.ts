/** SelectionRingUniforms is vec3 + f32 + f32 = 20 bytes, but the vec3 gives the struct 16-byte alignment, so WGSL rounds it up to 32 and a shorter buffer fails validation. */
export const SELECTION_UNIFORM_BYTES = 32;
