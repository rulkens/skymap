import type { BufferSlot } from '../../../@types/rendering/resources/BufferSlot';

/**
 * Make `slot.current` hold at least `bytes` (first allocation: the larger of `bytes` and the
 * spec's `initialBytes`), doubling so a growing cut reallocates O(log n) times. The old buffer is
 * destroyed and its contents are NOT carried over: callers rewrite the whole buffer every draw.
 */
export function ensureBufferBytes(device: GPUDevice, slot: BufferSlot, bytes: number): GPUBuffer {
  let buffer = slot.current;
  if (buffer !== null && buffer.size >= bytes) return buffer;
  let size = buffer?.size ?? Math.max(slot.initialBytes, 1);
  while (size < bytes) size *= 2;
  buffer?.destroy();
  buffer = device.createBuffer({
    label: slot.label,
    size,
    usage: slot.usage | GPUBufferUsage.COPY_DST,
  });
  slot.current = buffer;
  return buffer;
}
