import type { DynamicBuffer } from '../../../@types/rendering/resources/DynamicBuffer';
import type { DynamicBufferSpec } from '../../../@types/rendering/resources/DynamicBufferSpec';

export function createDynamicBuffer(spec: DynamicBufferSpec): DynamicBuffer {
  return { label: spec.label, usage: spec.usage, current: null };
}
