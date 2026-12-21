import type { ResizableBufferSpec } from '../../../@types/rendering/resources/ResizableBufferSpec';
import type { ResizableStorageOptions } from '../../../@types/rendering/resources/ResizableStorageOptions';
import type { StorageBufferOptions } from '../../../@types/rendering/resources/StorageBufferOptions';
import type { StorageBufferSpec } from '../../../@types/rendering/resources/StorageBufferSpec';

/**
 * A storage buffer a compute pass or a draw fills (particles, counters). Fixed: `bytes`, plus
 * `initial` for a static table. Resizable: `{ resizable: true }` when the size arrives with the
 * data. Either way the flags name other uses (`indirect`, `vertex`, `copySource`).
 */
export function storageBuffer(bytes: number, options?: StorageBufferOptions): StorageBufferSpec;
export function storageBuffer(options: ResizableStorageOptions): ResizableBufferSpec;
export function storageBuffer(
  first: number | ResizableStorageOptions,
  options: StorageBufferOptions = {},
): StorageBufferSpec | ResizableBufferSpec {
  return typeof first === 'number'
    ? { kind: 'storageBuffer', bytes: first, ...options }
    : { kind: 'storageBuffer', ...first };
}
