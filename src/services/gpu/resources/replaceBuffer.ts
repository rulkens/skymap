import type { BufferSlot } from '../../../@types/rendering/resources/BufferSlot';

/**
 * Replace `slot.current` with a new, empty GPU buffer of exactly `bytes`, freeing the old one (safe
 * right away: WebGPU keeps its memory until the submits already reading it finish). For a buffer
 * whose size is its element count; `ensureBufferBytes` is the one that doubles.
 */
export function replaceBuffer(device: GPUDevice, slot: BufferSlot, bytes: number): GPUBuffer {
  slot.current?.destroy();
  slot.current = device.createBuffer({
    label: slot.label,
    size: bytes,
    usage: slot.usage | GPUBufferUsage.COPY_DST,
  });
  return slot.current;
}
