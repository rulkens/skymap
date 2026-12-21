import type { GrowableBufferSpec } from './GrowableBufferSpec';

/** A `GrowableBufferSpec` on the GPU. `buffer` is the current object; only `ensureBufferBytes` replaces it, so read it at use, never keep it. */
export type GrowableBuffer = {
  readonly spec: GrowableBufferSpec;
  buffer: GPUBuffer;
};
