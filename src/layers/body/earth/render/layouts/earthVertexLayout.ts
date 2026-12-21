/** One buffer per attribute, in the slot order `earthMesh` uploads them. */
export const EARTH_VERTEX_LAYOUT: GPUVertexBufferLayout[] = [
  {
    arrayStride: 12, // 3 x f32 position
    attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }],
  },
  {
    arrayStride: 8, // 2 x f32 uv
    attributes: [{ shaderLocation: 1, offset: 0, format: 'float32x2' }],
  },
  {
    arrayStride: 12, // 3 x f32 tangent (unit +u=east)
    attributes: [{ shaderLocation: 2, offset: 0, format: 'float32x3' }],
  },
];
