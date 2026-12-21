/** Slot-0 corner quad (stride 8, one float32x2 at location 0), shared by both pipelines. */
export const MILKY_WAY_CLOUD_CORNER_LAYOUT: GPUVertexBufferLayout = {
  arrayStride: 8,
  attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x2' }],
};
