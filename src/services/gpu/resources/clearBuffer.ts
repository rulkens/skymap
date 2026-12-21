import type { BufferSlot } from '../../../@types/rendering/resources/BufferSlot';

/**
 * Free the slot's buffer and leave `current` null (the state before any upload), so a draw skips it.
 */
export function clearBuffer(slot: BufferSlot): void {
  slot.current?.destroy();
  slot.current = null;
  slot.uploaded = null;
}
