import type { MeshBuffersSpec } from '../../../@types/rendering/resources/MeshBuffersSpec';

/**
 * Static geometry uploaded once at creation: one vertex buffer per attribute array plus an index
 * buffer. Pick it over `vertexBuffer` when the mesh is data in hand, not filled by a draw.
 * Materialises to `{ vertex: GPUBuffer[], indices: GPUBuffer, ... }`; nothing replaces it.
 */
export function meshBuffers(
  label: string,
  vertex: readonly Float32Array[],
  indices: Uint16Array | Uint32Array,
): MeshBuffersSpec {
  return { kind: 'meshBuffers', label, vertex, indices };
}
