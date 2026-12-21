/** One buffer of cube corners, three f32 each. */
export const VOLUME_CORNER_LAYOUT: GPUVertexBufferLayout[] = [
  {
    arrayStride: 12,
    attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }],
  },
];
