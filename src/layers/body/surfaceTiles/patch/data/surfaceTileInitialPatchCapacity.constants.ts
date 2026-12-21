/**
 * Patches the draw's storage buffer and CPU scratch start with. A tilted view's working set
 * runs to ~1800 tiles (R14's measurement); both grow past this (`ensureBufferBytes`,
 * `patchInstanceScratch`), so it only sets how soon the first reallocation happens.
 */
export const SURFACE_TILE_INITIAL_PATCH_CAPACITY = 2048;
