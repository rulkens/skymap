import type { StructLayout } from './StructLayout';

/**
 * One vertex buffer generated from a shader's `@location` inputs (`vertexLayoutOf`): `layout` goes
 * into a pipeline's `buffers`, `record` is the same bytes as a struct so `writeVertices` can pack
 * named columns into them. `Fields` are the WGSL input names the buffer carries.
 */
export type VertexLayout<Fields extends string = string> = {
  readonly layout: GPUVertexBufferLayout;
  readonly fields: readonly Fields[];
  readonly record: StructLayout<{ readonly [K in Fields]: readonly number[] }>;
};
