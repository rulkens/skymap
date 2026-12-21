import { STELLAR_STREAMS_RECORD_F32 } from '../../../catalog/data/stellarStreamsFormat.constants';

/** One instance buffer: position, unit tangent, then size + luminosity + colour t + stream index as one float32x4. */
export const STELLAR_STREAMS_VERTEX_LAYOUT: GPUVertexBufferLayout[] = [
  {
    arrayStride: STELLAR_STREAMS_RECORD_F32 * 4,
    stepMode: 'instance',
    attributes: [
      { shaderLocation: 0, offset: 0, format: 'float32x3' },
      { shaderLocation: 1, offset: 12, format: 'float32x3' },
      { shaderLocation: 2, offset: 24, format: 'float32x4' },
    ],
  },
];
