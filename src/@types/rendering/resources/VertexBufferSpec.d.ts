/**
 * A fixed-size vertex buffer: a static quad (`initial`) or an instance buffer of a known cap a draw
 * refills; materialises to a `GPUBuffer` that never changes. Pick `meshBuffers` for a mesh in hand,
 * `bufferSlot` for a size that grows or arrives with data.
 */
export type VertexBufferSpec = {
  readonly kind: 'vertexBuffer';
  readonly label: string;
  readonly bytes: number;
  /** Written once at creation (a static quad's corners); absent for a buffer a draw fills. */
  readonly initial?: ArrayBufferView;
};
