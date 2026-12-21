import type { ReadbackBufferSpec } from '../../../@types/rendering/resources/ReadbackBufferSpec';

export function readbackBuffer(label: string, bytes: number): ReadbackBufferSpec {
  return { kind: 'readbackBuffer', label, bytes };
}
