import type { ScratchSpec } from './ScratchSpec';

/** A scratch that materialises as an ArrayBuffer, for a typed view the caller picks (a Float64Array, a Uint32Array). */
export type ByteScratchSpec = ScratchSpec<{ readonly bytes: number }>;
