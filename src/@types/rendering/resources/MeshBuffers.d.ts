/** A `MeshBuffersSpec` on the GPU. `drawMesh` binds `vertex[i]` to slot i. */
export type MeshBuffers = {
  readonly vertex: readonly GPUBuffer[];
  readonly index: GPUBuffer;
  readonly indexFormat: GPUIndexFormat;
  readonly indexCount: number;
};
