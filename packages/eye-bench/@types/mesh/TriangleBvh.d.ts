/** A bounding-volume tree over one mesh's triangles (`buildTriangleBvh`), for sight-line tests.
 * Nodes are depth first: an inner node's left child is the next node, `meta` holds its right one. */
export type TriangleBvh = {
  readonly positions: Float32Array;
  readonly indices: Uint32Array;
  /** Triangle ids in leaf order; a leaf names a run of them. */
  readonly order: Uint32Array;
  /** Per node its box, min xyz then max xyz. */
  readonly bounds: Float32Array;
  /** Per node two words: an inner node's right child and 0, or a leaf's first `order` slot and its count. */
  readonly meta: Uint32Array;
};
