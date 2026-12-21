import type { GrowableBufferSpec } from '../../../@types/rendering/resources/GrowableBufferSpec';

export function growableBuffer(
  label: string,
  bytes: number,
  extraUsage?: GPUBufferUsageFlags,
): GrowableBufferSpec {
  return extraUsage === undefined
    ? { kind: 'growableBuffer', label, bytes }
    : { kind: 'growableBuffer', label, bytes, extraUsage };
}
