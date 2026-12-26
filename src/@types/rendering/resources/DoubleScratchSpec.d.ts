import type { ScratchSpec } from './ScratchSpec';

/** A scratch that materialises as a Float64Array: values a draw must keep in f64 until it splits them for the GPU. */
export type DoubleScratchSpec = ScratchSpec<{ readonly f64s: number }>;
