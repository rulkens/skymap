import {
  MARKER_HALO_BYTE_OFFSET,
  MARKER_INSTANCE_BYTES,
  MARKER_PICKABLE_BYTE_OFFSET,
  MARKER_RING_BYTE_OFFSET,
} from '../../data/structureMarkerInstance.constants';

export const MARKER_VERTEX_BUFFERS: GPUVertexBufferLayout[] = [
  {
    arrayStride: MARKER_INSTANCE_BYTES,
    stepMode: 'instance',
    attributes: [
      { shaderLocation: 0, offset: 0, format: 'float32x4' }, // positionAndRadius
      { shaderLocation: 1, offset: MARKER_HALO_BYTE_OFFSET, format: 'float32x4' }, // haloColorAndAlpha
      { shaderLocation: 2, offset: MARKER_RING_BYTE_OFFSET, format: 'float32x4' }, // ringColorAndAlpha
      { shaderLocation: 3, offset: MARKER_PICKABLE_BYTE_OFFSET, format: 'float32' }, // pickable
    ],
  },
];
