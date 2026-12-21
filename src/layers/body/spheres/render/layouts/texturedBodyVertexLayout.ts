/** One buffer per attribute, in the slot order `uvSphereMesh` uploads them. */
export const TEXTURED_BODY_VERTEX_LAYOUT: GPUVertexBufferLayout[] = [
  {
    arrayStride: 12, // 3 x f32 position
    attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }],
  },
  {
    arrayStride: 8, // 2 x f32 uv
    attributes: [{ shaderLocation: 1, offset: 0, format: 'float32x2' }],
  },
];
