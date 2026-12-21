import type { BufferSlot } from '../../../@types/rendering/resources/BufferSlot';
import { replaceBuffer } from './replaceBuffer';

/** Replace `slot.current` with a new GPU buffer holding `data`, freeing the old one. */
export function setBufferData(device: GPUDevice, slot: BufferSlot, data: ArrayBufferView): void {
  device.queue.writeBuffer(
    replaceBuffer(device, slot, data.byteLength),
    0,
    data as GPUAllowSharedBufferSource,
  );
}
