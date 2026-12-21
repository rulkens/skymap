/**
 * Patches one draw can hold. A tilted view's working set runs to ~1800 tiles (R14's measurement),
 * so 4096 leaves headroom; the buffer is fixed because a renderer's resources are never resized.
 * `drawSurfaceTiles` draws the nearest `capacity` of a longer cut rather than overrun.
 */
export const SURFACE_TILE_PATCH_CAPACITY = 4096;
