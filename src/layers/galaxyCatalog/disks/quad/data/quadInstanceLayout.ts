/**
 * The per-instance record both disk renderers share: four `float32x4` slots (location 0..3),
 * 16 floats. The fourth slot is the textured disk's hi-res LOD tuple; the procedural disk
 * zero-fills it so both ride one vertex layout.
 */
export const FLOATS_PER_INSTANCE = 16;
export const BYTES_PER_INSTANCE = FLOATS_PER_INSTANCE * 4;
