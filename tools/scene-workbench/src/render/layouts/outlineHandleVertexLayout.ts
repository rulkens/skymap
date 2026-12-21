import { FLOATS_PER_HANDLE, FLOATS_PER_POINT } from '../data/outlineOverlayLayout.constants';

export const OUTLINE_HANDLE_VERTEX_LAYOUT: GPUVertexBufferLayout = {
  arrayStride: FLOATS_PER_HANDLE * Float32Array.BYTES_PER_ELEMENT,
  stepMode: 'instance',
  attributes: [
    { shaderLocation: 0, offset: 0, format: 'float32x3' },
    {
      shaderLocation: 1,
      offset: FLOATS_PER_POINT * Float32Array.BYTES_PER_ELEMENT,
      format: 'float32',
    },
  ],
};
