/** The unit sphere's positions, one buffer: slot 0. */
export const SHELL_VERTEX_LAYOUT: readonly GPUVertexBufferLayout[] = [
  {
    arrayStride: 12, // 3 × f32 position
    attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }],
  },
];
