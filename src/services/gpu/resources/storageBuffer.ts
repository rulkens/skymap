import type { StorageBufferSpec } from '../../../@types/rendering/resources/StorageBufferSpec';

export function storageBuffer(
  label: string,
  bytes: number,
  initial?: ArrayBufferView,
  extraUsage?: GPUBufferUsageFlags,
): StorageBufferSpec {
  return { kind: 'storageBuffer', label, bytes, initial, extraUsage };
}
