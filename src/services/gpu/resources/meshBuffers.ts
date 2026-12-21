import type { MeshBuffersSpec } from '../../../@types/rendering/resources/MeshBuffersSpec';

export function meshBuffers(
  label: string,
  vertex: readonly Float32Array[],
  indices: Uint16Array | Uint32Array,
): MeshBuffersSpec {
  return { kind: 'meshBuffers', label, vertex, indices };
}
