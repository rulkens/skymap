import type { DynamicBuffer } from '../../../@types/rendering/resources/DynamicBuffer';

/**
 * Replace `buffer.current` with a new GPU buffer holding `data`, freeing the old one. The old one is safe to free right away: WebGPU keeps its memory
 * until the submits already reading it finish.
 */
export function setDynamicBuffer(
  device: GPUDevice,
  buffer: DynamicBuffer,
  data: ArrayBufferView,
): void {
  buffer.current?.destroy();
  buffer.current = device.createBuffer({
    label: buffer.label,
    size: data.byteLength,
    usage: buffer.usage | GPUBufferUsage.COPY_DST,
  });
  device.queue.writeBuffer(buffer.current, 0, data as GPUAllowSharedBufferSource);
}
