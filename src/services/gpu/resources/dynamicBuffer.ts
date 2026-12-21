import type { DynamicBufferSpec } from '../../../@types/rendering/resources/DynamicBufferSpec';

export function dynamicBuffer(label: string, usage: GPUBufferUsageFlags): DynamicBufferSpec {
  return { kind: 'dynamicBuffer', label, usage };
}
