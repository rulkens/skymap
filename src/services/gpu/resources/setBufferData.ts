import type { BufferSlot } from '../../../@types/rendering/resources/BufferSlot';

/**
 * Replace `slot.current` with a new GPU buffer holding `data`, freeing the old one. The old one is safe to free right away: WebGPU keeps its memory
 * until the submits already reading it finish.
 */
export function setBufferData(device: GPUDevice, slot: BufferSlot, data: ArrayBufferView): void {
  slot.current?.destroy();
  slot.current = device.createBuffer({
    label: slot.label,
    size: data.byteLength,
    usage: slot.usage | GPUBufferUsage.COPY_DST,
  });
  device.queue.writeBuffer(slot.current, 0, data as GPUAllowSharedBufferSource);
}
