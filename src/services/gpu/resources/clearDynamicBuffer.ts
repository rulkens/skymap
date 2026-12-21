import type { DynamicBuffer } from '../../../@types/rendering/resources/DynamicBuffer';

export function clearDynamicBuffer(buffer: DynamicBuffer): void {
  buffer.current?.destroy();
  buffer.current = null;
}
