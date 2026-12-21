import { STAR_POINT_STRIDE_BYTES } from '../../data/starPointStrideBytes.constants';

export const STAR_POINTS_INSTANCE_LAYOUT: readonly GPUVertexBufferLayout[] = [
  {
    arrayStride: STAR_POINT_STRIDE_BYTES,
    stepMode: 'instance',
    attributes: [
      { shaderLocation: 0, offset: 0, format: 'float32x3' }, // position
      { shaderLocation: 1, offset: 12, format: 'float32x3' }, // color
      { shaderLocation: 2, offset: 24, format: 'float32' }, // absMag
    ],
  },
];
