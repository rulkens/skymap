import type { BufferSlot } from '../../../@types/rendering/resources/BufferSlot';
import type { BufferSlotSpec } from '../../../@types/rendering/resources/BufferSlotSpec';

/** A buffer slot, empty: it holds no GPU buffer until the first `ensureBufferBytes` makes one. */
export function createBufferSlot(spec: BufferSlotSpec, label: string): BufferSlot {
  return {
    label,
    usage: spec.usage,
    initialBytes: spec.initialBytes ?? 0,
    current: null,
  };
}
