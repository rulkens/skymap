import type { GrowableBuffer } from '../../../@types/rendering/resources/GrowableBuffer';
import { createBufferResource } from './createBufferResource';

/**
 * Make `growable.buffer` hold at least `bytes`, doubling so a growing cut reallocates O(log n)
 * times. The old buffer is destroyed and its contents are NOT carried over: callers rewrite the
 * whole buffer every draw.
 */
export function ensureBufferBytes(
  device: GPUDevice,
  growable: GrowableBuffer,
  bytes: number,
): GPUBuffer {
  if (bytes > growable.buffer.size) {
    let size = growable.buffer.size;
    while (size < bytes) size *= 2;
    growable.buffer.destroy();
    growable.buffer = createBufferResource(device, {
      kind: 'storageBuffer',
      label: growable.spec.label,
      bytes: size,
      extraUsage: growable.spec.extraUsage,
    });
  }
  return growable.buffer;
}
