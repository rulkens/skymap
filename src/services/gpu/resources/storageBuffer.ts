import type { StorageBufferSpec } from '../../../@types/rendering/resources/StorageBufferSpec';

export function storageBuffer(
  label: string,
  bytes: number,
  initial?: ArrayBufferView,
): StorageBufferSpec {
  return { kind: 'storageBuffer', label, bytes, initial };
}
