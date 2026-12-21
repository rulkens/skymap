import type { BufferSlotSpec } from '../../../@types/rendering/resources/BufferSlotSpec';

export function bufferSlot(
  label: string,
  usage: GPUBufferUsageFlags,
  initialBytes?: number,
): BufferSlotSpec {
  return initialBytes === undefined
    ? { kind: 'bufferSlot', label, usage }
    : { kind: 'bufferSlot', label, usage, initialBytes };
}
