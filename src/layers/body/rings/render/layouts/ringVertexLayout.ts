/** Positions only: the fragment derives the strip u from the local position and the inner ratio. */
export const RING_VERTEX_LAYOUT: GPUVertexBufferLayout[] = [
  {
    arrayStride: 12, // 3 x f32 position
    attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }],
  },
];
