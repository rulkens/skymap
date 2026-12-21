import type { StorageBufferSpec } from '../../../@types/rendering/resources/StorageBufferSpec';

export function storageBuffer(
  label: string,
  bytes: number,
  extraUsage?: GPUBufferUsageFlags,
): StorageBufferSpec {
  return extraUsage === undefined
    ? { kind: 'storageBuffer', label, bytes }
    : { kind: 'storageBuffer', label, bytes, extraUsage };
}
