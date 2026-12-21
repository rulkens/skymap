import type { GrowableBufferSpec } from '../../../@types/rendering/resources/GrowableBufferSpec';

export function growableBuffer(label: string, bytes: number): GrowableBufferSpec {
  return { kind: 'growableBuffer', label, bytes };
}
