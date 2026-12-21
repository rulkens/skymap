import { BODY_GLINT_STRIDE } from '../../data/bodyGlintStride.constants';

export const BODY_GLINT_VERTEX_LAYOUT: GPUVertexBufferLayout[] = [
  {
    arrayStride: BODY_GLINT_STRIDE,
    stepMode: 'instance',
    attributes: [
      { shaderLocation: 0, offset: 0, format: 'float32x3' }, // position
      { shaderLocation: 1, offset: 12, format: 'float32x3' }, // color
      { shaderLocation: 2, offset: 24, format: 'float32' }, // brightness
    ],
  },
];
