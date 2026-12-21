import { GLYPH_INSTANCE_BYTES } from '../../../../../../data/labels/glyphInstanceBytes';
import { UNIT_QUAD_VERTEX_LAYOUT } from '../../../../lib/unitQuad';

export const LABEL_GLYPH_VERTEX_LAYOUT: readonly GPUVertexBufferLayout[] = [
  UNIT_QUAD_VERTEX_LAYOUT,
  {
    arrayStride: GLYPH_INSTANCE_BYTES,
    stepMode: 'instance',
    attributes: [
      { shaderLocation: 1, offset: 0, format: 'float32x2' }, // localOffset
      { shaderLocation: 2, offset: 8, format: 'float32x2' }, // localSize
      { shaderLocation: 3, offset: 16, format: 'float32x4' }, // uvRect
      { shaderLocation: 4, offset: 32, format: 'uint32' }, // labelIndex
      { shaderLocation: 5, offset: 36, format: 'uint32' }, // fontIndex
    ],
  },
];
