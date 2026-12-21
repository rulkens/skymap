/**
 * Static geometry uploaded once: one vertex buffer per attribute array, in the slot order the
 * pipeline's `buffers` declare, plus an index buffer. Pick it over `vertexBuffer` when the mesh is
 * data in hand; nothing replaces it.
 */
export type MeshBuffersSpec = {
  readonly kind: 'meshBuffers';
  readonly label: string;
  readonly vertex: readonly Float32Array[];
  readonly indices: Uint16Array | Uint32Array;
};
