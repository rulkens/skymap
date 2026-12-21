/** The depth-sorted draw order, stepped as one u32 per instance. */
export const SPLAT_ORDER_VERTEX_LAYOUT: GPUVertexBufferLayout = {
  arrayStride: 4,
  stepMode: 'instance',
  attributes: [{ shaderLocation: 0, offset: 0, format: 'uint32' }],
};
