import type { BufferSlot } from '../../../@types/rendering/resources/BufferSlot';
import type { BufferSlotSpec } from '../../../@types/rendering/resources/BufferSlotSpec';

export function createBufferSlot(spec: BufferSlotSpec): BufferSlot {
  return {
    label: spec.label,
    usage: spec.usage,
    initialBytes: spec.initialBytes ?? 0,
    current: null,
  };
}
