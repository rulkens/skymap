import type { BodyPickCursors } from '../@types/BodyPickCursors';

/**
 * Per-submit slot cursors, keyed on the renderer's sphere uniform buffer. Every `writeBuffer` in a
 * submit lands before the GPU runs any recorded command, so each draw needs its own bytes; the
 * cursor resets only in `beginBodyPickSubmit`, never per pass (one submit records several passes).
 */
export const bodyPickCursors = new WeakMap<GPUBuffer, BodyPickCursors>();
