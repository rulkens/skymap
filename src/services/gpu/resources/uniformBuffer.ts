import type { UniformBufferSpec } from '../../../@types/rendering/resources/UniformBufferSpec';

export function uniformBuffer(label: string, bytes: number, slots?: number): UniformBufferSpec {
  return slots === undefined
    ? { kind: 'uniformBuffer', label, bytes }
    : { kind: 'uniformBuffer', label, bytes, slots };
}
