/** A storage buffer of `bytes` bytes, written by queue or by compute. `extraUsage` adds flags such as INDIRECT. */
export type StorageBufferSpec = {
  readonly kind: 'storageBuffer';
  readonly label: string;
  readonly bytes: number;
  readonly extraUsage?: GPUBufferUsageFlags;
};
