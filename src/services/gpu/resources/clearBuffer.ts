import type { BufferSlot } from '../../../@types/rendering/resources/BufferSlot';

export function clearBuffer(slot: BufferSlot): void {
  slot.current?.destroy();
  slot.current = null;
}
