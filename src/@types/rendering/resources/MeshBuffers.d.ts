import type { MeshStreamName } from './MeshStreamName';

/** A `MeshBuffersSpec` on the GPU: each stream's buffer under its name; `drawMesh` binds `vertex[i]` to slot i. */
export type MeshBuffers<K extends MeshStreamName = never> = {
  readonly [P in K]: GPUBuffer;
} & {
  readonly vertex: readonly GPUBuffer[];
  readonly index: GPUBuffer;
  readonly indexFormat: GPUIndexFormat;
  readonly indexCount: number;
};
