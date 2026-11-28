import type { createEyeBenchStore } from '../../src/store/createEyeBenchStore';

/** The bench's concrete store, derived from its factory (type-only import: no runtime cycle). */
export type EyeBenchStore = ReturnType<typeof createEyeBenchStore>;
