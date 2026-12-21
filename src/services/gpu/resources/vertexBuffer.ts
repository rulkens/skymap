import type { VertexBufferSpec } from '../../../@types/rendering/resources/VertexBufferSpec';

/**
 * A fixed-size vertex buffer: a static quad (`initial`) or an instance buffer of a known cap that a
 * draw refills. For geometry of a known mesh use `meshBuffers`; for a size that grows or arrives
 * with data use `bufferSlot`. Materialises to a `GPUBuffer` that never changes.
 */
export function vertexBuffer(
  label: string,
  bytes: number,
  initial?: ArrayBufferView,
): VertexBufferSpec {
  return { kind: 'vertexBuffer', label, bytes, initial };
}
