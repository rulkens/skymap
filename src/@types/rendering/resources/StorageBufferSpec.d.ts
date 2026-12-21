/**
 * A fixed-size storage buffer, written by queue or by compute (particles, counters); materialises
 * to a `GPUBuffer` that never changes. The flags name other uses (`indirect` draw arguments,
 * `vertex` instances a compute pass wrote, `copySource` for a readback). Pick `resizable` (a
 * `ResizableBufferSpec`) when the size is only known when the data arrives.
 */
export type StorageBufferSpec = {
  readonly kind: 'storageBuffer';
  readonly bytes: number;
  readonly indirect?: boolean;
  readonly vertex?: boolean;
  readonly copySource?: boolean;
  /** Written once at creation (a static table); absent for a buffer a draw fills. */
  readonly initial?: ArrayBufferView;
};
