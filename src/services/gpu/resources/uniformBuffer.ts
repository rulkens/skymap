import type { UniformBufferSpec } from '../../../@types/rendering/resources/UniformBufferSpec';

export function uniformBuffer(label: string, bytes: number): UniformBufferSpec {
  return { kind: 'uniformBuffer', label, bytes };
}
