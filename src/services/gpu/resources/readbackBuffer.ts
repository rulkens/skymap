import type { ReadbackBufferSpec } from '../../../@types/rendering/resources/ReadbackBufferSpec';

export function readbackBuffer(bytes: number): ReadbackBufferSpec {
  return { kind: 'readbackBuffer', bytes };
}
