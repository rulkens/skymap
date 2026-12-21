/**
 * A `DynamicBufferSpec` on the GPU. `current` is null until `setDynamicBuffer` sizes it and
 * after `clearDynamicBuffer`; only those two change it, so a draw reads it fresh and skips on null.
 */
export type DynamicBuffer = {
  readonly label: string;
  readonly usage: GPUBufferUsageFlags;
  current: GPUBuffer | null;
};
