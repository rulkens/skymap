import type { StorageBufferSpec } from '../../../@types/rendering/resources/StorageBufferSpec';

/**
 * A fixed-size storage buffer a compute pass or a draw fills (particles, counters); `initial`
 * fills a static table, `extraUsage` adds flags such as INDIRECT. Pick `bufferSlot` instead when
 * the size is not known until the data arrives. Materialises to a `GPUBuffer` that never changes.
 */
export function storageBuffer(
  label: string,
  bytes: number,
  initial?: ArrayBufferView,
  extraUsage?: GPUBufferUsageFlags,
): StorageBufferSpec {
  return { kind: 'storageBuffer', label, bytes, initial, extraUsage };
}
