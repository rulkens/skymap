/** triCorner: one triangle circumscribing the unit disc, half the vertex work of a quad. */
const VERTICES_PER_DOT = 3;

/** DrawIndirectArgs; the compute adds the instance count (word 1) after a clear. */
export const ASTEROID_DRAW_ARGS = new Uint32Array([VERTICES_PER_DOT, 0, 0, 0]);

/** Byte offset of the instance count inside the draw args. */
export const ASTEROID_INSTANCE_COUNT_BYTE = 4;
