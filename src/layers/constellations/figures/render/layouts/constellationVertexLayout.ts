import { UNIT_QUAD_VERTEX_LAYOUT } from '../../../../../services/gpu/lib/unitQuad';
import { FLOATS_PER_SEGMENT } from '../../data/constellationSegmentFloats.constants';

/** Slot 0 the shared unit-quad corners; slot 1 per instance aWorld + aAppMag + bWorld + bAppMag (32-byte stride). */
export const CONSTELLATION_VERTEX_LAYOUT: GPUVertexBufferLayout[] = [
  UNIT_QUAD_VERTEX_LAYOUT,
  {
    arrayStride: FLOATS_PER_SEGMENT * 4,
    stepMode: 'instance',
    attributes: [
      { shaderLocation: 1, offset: 0, format: 'float32x3' },
      { shaderLocation: 2, offset: 12, format: 'float32' },
      { shaderLocation: 3, offset: 16, format: 'float32x3' },
      { shaderLocation: 4, offset: 28, format: 'float32' },
    ],
  },
];
