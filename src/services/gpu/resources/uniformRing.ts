import type { UniformRingSpec } from '../../../@types/rendering/resources/UniformRingSpec';

export function uniformRing(label: string, bytes: number): UniformRingSpec {
  return { kind: 'uniformRing', label, bytes };
}
