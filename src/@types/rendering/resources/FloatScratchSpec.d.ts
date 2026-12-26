import type { ScratchSpec } from './ScratchSpec';

/** A scratch that materialises as a Float32Array: a uniform or instance image written each draw. */
export type FloatScratchSpec = ScratchSpec<{ readonly floats: number }>;
