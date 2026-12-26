import type { BufferSlot } from '../../../@types/rendering/resources/BufferSlot';
import type { ResizableBufferSpec } from '../../../@types/rendering/resources/ResizableBufferSpec';

const ROLE_USAGE = {
  storageBuffer: GPUBufferUsage.STORAGE,
  vertexBuffer: GPUBufferUsage.VERTEX,
  uniformBuffer: GPUBufferUsage.UNIFORM,
  indexBuffer: GPUBufferUsage.INDEX,
};

/** A buffer slot, empty: it holds no GPU buffer until the first `ensureBufferBytes` makes one. */
export function createBufferSlot(spec: ResizableBufferSpec, label: string): BufferSlot {
  return {
    label,
    usage:
      ROLE_USAGE[spec.kind] |
      (spec.indirect ? GPUBufferUsage.INDIRECT : 0) |
      (spec.vertex ? GPUBufferUsage.VERTEX : 0) |
      (spec.copySource ? GPUBufferUsage.COPY_SRC : 0),
    initialBytes: spec.initialBytes ?? 0,
    current: null,
    uploaded: null,
  };
}
