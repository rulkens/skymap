/** GPU milliseconds one frame may spend on fluid steps: sizes each chunk so a slow phone spreads the rebuild over more frames instead of blocking the queue. */
export const ISM_MAP_FLUID_CHUNK_BUDGET_MS = 6;

/** Chunks outstanding on the queue at once: the next is submitted before the previous resolves, so the GPU is never idle between chunks while frames still slip in between. */
export const ISM_MAP_FLUID_CHUNKS_IN_FLIGHT = 2;
