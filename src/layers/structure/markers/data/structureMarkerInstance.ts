/**
 * The marker instance layout (VsIn in structureMarker/io.wesl): position.xyz + radius, halo
 * rgba, ring rgba, pickable. 13 floats = 52 bytes. Halo and ring carry independent tints so a
 * void, which opts out of the halo (alpha 0), still shows its own ring colour.
 */

export const MARKER_INSTANCE_FLOATS = 13;
export const MARKER_PICKABLE_FLOAT = 12;
export const MARKER_INSTANCE_BYTES = MARKER_INSTANCE_FLOATS * 4;
export const MARKER_HALO_BYTE_OFFSET = 4 * 4;
export const MARKER_RING_BYTE_OFFSET = 8 * 4;
export const MARKER_PICKABLE_BYTE_OFFSET = MARKER_PICKABLE_FLOAT * 4;
/** The instances the CPU array and GPU buffer start with; both double past it. */
export const MARKER_INITIAL_CAPACITY = 64;
/** SourceUniforms: a u32 pick code, padded to 16 bytes. */
export const MARKER_SOURCE_UNIFORM_BYTES = 16;
/** The zeroed FadeUniforms the shaders never read but the pipeline layout lists at group 1. */
export const MARKER_FADE_DUMMY_BYTES = 16;
