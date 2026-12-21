/**
 * Byte-exact with `shaders/localBubble/shell.wesl` (`@group(0)` uniforms), in f32 indices:
 *   0..19   cam       lib::camera CameraUniforms: viewProj; viewportPx stays 0 (the shell never reads it)
 *   20..35  model     mat4x4, FRAME_TO_WORLD[frame] x translate(centrePc x PC_TO_MPC) x scale(PC_TO_MPC)
 *   36..38  eye       vec3
 *   39      opacity   f32
 *   40..42  tint      vec3 (LOCAL_BUBBLE_TINT); 43 is pad
 */
export const LOCAL_BUBBLE_UNIFORM_BYTES = 176;
export const LOCAL_BUBBLE_MODEL_F32 = 20;
export const LOCAL_BUBBLE_EYE_F32 = 36;
export const LOCAL_BUBBLE_OPACITY_F32 = 39;
export const LOCAL_BUBBLE_TINT_F32 = 40;
