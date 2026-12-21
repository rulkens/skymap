import type { StructLayout } from './StructLayout';

/**
 * One vertex buffer generated from a shader's `@location` inputs (`vertexLayoutOf`). It is a
 * `GPUVertexBufferLayout` itself, so a pipeline lists it in `buffers` as is; `record` is the same
 * bytes as a struct so `writeVertices` can pack named columns into them. `fields` are the WGSL
 * input names the buffer carries.
 */
export type VertexLayout<Fields extends string = string> = GPUVertexBufferLayout & {
  readonly fields: readonly Fields[];
  readonly record: StructLayout<{ readonly [K in Fields]: readonly number[] }>;
};
