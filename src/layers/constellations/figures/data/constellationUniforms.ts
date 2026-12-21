/**
 * Byte layout of `shaders/constellations/io.wesl`'s `Uniforms`, in f32 indices: 0..19 is the
 * shared `CameraUniforms` prefix (lib/camera.wesl), then halfWidthPx at 20 (byte 80), intensity
 * at 21, lineColor vec3 at 24 (byte 96, its 16-byte alignment), and a tail pad to 112 bytes.
 */
export const CONSTELLATION_UNIFORM_BYTES = 112;
export const CONSTELLATION_HALFWIDTH_F32 = 20;
export const CONSTELLATION_INTENSITY_F32 = 21;
export const CONSTELLATION_COLOR_F32 = 24;
