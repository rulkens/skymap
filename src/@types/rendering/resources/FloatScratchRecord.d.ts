import type { FloatScratchSpec } from './FloatScratchSpec';

/** One capacity of a scratch pool: a Float32Array a growing batch is packed into. */
export type FloatScratchRecord = { words: FloatScratchSpec };
