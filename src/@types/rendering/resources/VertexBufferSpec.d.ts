/** A vertex buffer of `bytes` bytes the CPU rewrites (per-instance data, trail heads). */
export type VertexBufferSpec = {
  readonly kind: 'vertexBuffer';
  readonly label: string;
  readonly bytes: number;
};
