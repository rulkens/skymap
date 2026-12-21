/**
 * A fixed-size storage buffer, written by queue or by compute (particles, counters); materialises
 * to a `GPUBuffer` that never changes. `extraUsage` adds flags such as INDIRECT. Pick `bufferSlot`
 * when the size is only known when the data arrives.
 */
export type StorageBufferSpec = {
  readonly kind: 'storageBuffer';
  readonly label: string;
  readonly bytes: number;
  readonly extraUsage?: GPUBufferUsageFlags;
  /** Written once at creation (a static table); absent for a buffer a draw fills. */
  readonly initial?: ArrayBufferView;
};
