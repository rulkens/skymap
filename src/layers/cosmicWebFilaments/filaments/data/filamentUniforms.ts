/**
 * Byte layout of `shaders/filaments/io.wesl`'s `Uniforms`, in f32 indices: 0..19 is the shared
 * `CameraUniforms` prefix, then halfWidthPx at 20, intensityScale at 21, baseTint vec3 at 24
 * (byte 96, its 16-byte alignment) and hotTint vec3 at 28 (byte 112); 128 bytes in all.
 */
export const FILAMENT_UNIFORM_BYTES = 128;
export const FILAMENT_HALFWIDTH_F32 = 20;
export const FILAMENT_INTENSITY_F32 = 21;
export const FILAMENT_BASE_TINT_F32 = 24;
export const FILAMENT_HOT_TINT_F32 = 28;
