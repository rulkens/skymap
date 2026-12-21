import { BYTES_PER_INSTANCE } from '../../data/quadInstanceLayout.constants';

/** The instance buffer layout, byte-for-byte what both disk vertex shaders declare at @location 0..3. */
export const QUAD_INSTANCE_BUFFER: GPUVertexBufferLayout = {
  arrayStride: BYTES_PER_INSTANCE,
  stepMode: 'instance',
  attributes: [
    { shaderLocation: 0, offset: 0, format: 'float32x4' },
    { shaderLocation: 1, offset: 16, format: 'float32x4' },
    { shaderLocation: 2, offset: 32, format: 'float32x4' },
    { shaderLocation: 3, offset: 48, format: 'float32x4' },
  ],
};
