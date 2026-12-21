import { PLANET_INSTANCE_STRIDE } from '../../data/planetInstanceStride.constants';

/**
 * Slot 0 the proxy sphere's positions, slot 1 the per-instance record at `@location`s 1..7. Byte
 * offsets must match `planet/vertex.wesl` exactly. `camPosLocal` takes a whole `vec4` slot:
 * packing it into the free `.w` lanes would split it across two attributes to save 16 bytes.
 */
export const PLANET_VERTEX_LAYOUT: GPUVertexBufferLayout[] = [
  {
    arrayStride: 12, // 3 x f32 position (per-vertex)
    attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }],
  },
  {
    arrayStride: PLANET_INSTANCE_STRIDE,
    stepMode: 'instance',
    attributes: [
      { shaderLocation: 1, offset: 0, format: 'float32x4' }, // mvp column 0
      { shaderLocation: 2, offset: 16, format: 'float32x4' }, // mvp column 1
      { shaderLocation: 3, offset: 32, format: 'float32x4' }, // mvp column 2
      { shaderLocation: 4, offset: 48, format: 'float32x4' }, // mvp column 3
      { shaderLocation: 5, offset: 64, format: 'float32x4' }, // albedo (rgb + pad)
      { shaderLocation: 6, offset: 80, format: 'float32x4' }, // sunDirLocal (xyz + pad)
      { shaderLocation: 7, offset: 96, format: 'float32x4' }, // camPosLocal (xyz + pad)
    ],
  },
];
