/** One instance record: posKm and velKmS (3 floats each), then catalog index, class, profile (u32). */
export const SATELLITE_INSTANCE_STRIDE = 36;

export const SATELLITE_INSTANCE_ATTRIBUTES: readonly GPUVertexAttribute[] = [
  { shaderLocation: 0, offset: 0, format: 'float32x3' },
  { shaderLocation: 1, offset: 12, format: 'float32x3' },
  { shaderLocation: 2, offset: 24, format: 'uint32' },
  { shaderLocation: 3, offset: 28, format: 'uint32' },
  { shaderLocation: 4, offset: 32, format: 'uint32' },
];
