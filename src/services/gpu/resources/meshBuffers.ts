import type { MeshArrays } from '../../../@types/rendering/resources/MeshArrays';
import type { MeshBuffersSpec } from '../../../@types/rendering/resources/MeshBuffersSpec';
import type { MeshStreamName } from '../../../@types/rendering/resources/MeshStreamName';

/**
 * Static geometry uploaded once at creation: one vertex buffer per named stream (slot order is
 * the key order) plus an index buffer, read back as `mesh.positions`, `mesh.uvs`, ... Pick it over
 * `vertexBuffer` when the mesh is data in hand, not filled by a draw. Nothing replaces it.
 */
export function meshBuffers<
  A extends Partial<Record<MeshStreamName, Float32Array>> & MeshArrays<never>,
>(arrays: A): MeshBuffersSpec<keyof A & MeshStreamName> {
  return { kind: 'meshBuffers', arrays } as MeshBuffersSpec<keyof A & MeshStreamName>;
}
