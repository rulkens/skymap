import type { MeshArrays } from './MeshArrays';
import type { MeshStreamName } from './MeshStreamName';

/**
 * Static geometry uploaded once: one vertex buffer per named stream, in the slot order the
 * pipeline's `buffers` declare (the key order of `arrays`), plus an index buffer. Pick it over
 * `vertexBuffer` when the mesh is data in hand; nothing replaces it.
 */
export type MeshBuffersSpec<K extends MeshStreamName = never> = {
  readonly kind: 'meshBuffers';
  readonly arrays: MeshArrays<K>;
};
