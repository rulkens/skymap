import { FLOATS_PER_POINT } from '../data/outlineOverlayLayout.constants';

export const OUTLINE_EDGE_VERTEX_LAYOUT: GPUVertexBufferLayout = {
  arrayStride: FLOATS_PER_POINT * Float32Array.BYTES_PER_ELEMENT,
  stepMode: 'vertex',
  attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }],
};
