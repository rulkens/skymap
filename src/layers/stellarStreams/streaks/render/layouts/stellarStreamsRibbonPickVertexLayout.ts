import { STELLAR_STREAM_RIBBON_RECORD_LANES } from '../../data/stellarStreamRibbonRecord.constants';

/** One instance buffer: ends a and b xyz, half-width, then the stream index as u32. */
export const STELLAR_STREAMS_RIBBON_PICK_VERTEX_LAYOUT: GPUVertexBufferLayout[] = [
  {
    arrayStride: STELLAR_STREAM_RIBBON_RECORD_LANES * 4,
    stepMode: 'instance',
    attributes: [
      { shaderLocation: 0, offset: 0, format: 'float32x3' },
      { shaderLocation: 1, offset: 12, format: 'float32x3' },
      { shaderLocation: 2, offset: 24, format: 'float32' },
      { shaderLocation: 3, offset: 28, format: 'uint32' },
    ],
  },
];
