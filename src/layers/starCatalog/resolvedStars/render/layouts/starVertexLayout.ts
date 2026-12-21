/** Positions only: a flat emissive fragment samples nothing, so no uv stream is declared. */
export const STAR_VERTEX_LAYOUT: readonly GPUVertexBufferLayout[] = [
  {
    arrayStride: 12, // 3 x f32 position
    attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }],
  },
];
