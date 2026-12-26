/**
 * A fixed-size index buffer, written once at creation from `initial`; materialises to a
 * `GPUBuffer` that never changes. Pick `resizable` (a `ResizableBufferSpec`) when the size
 * arrives with the data and is replaced, `meshBuffers` for a mesh's own indices.
 */
export type IndexBufferSpec = {
  readonly kind: 'indexBuffer';
  readonly bytes: number;
  readonly initial?: ArrayBufferView;
};
