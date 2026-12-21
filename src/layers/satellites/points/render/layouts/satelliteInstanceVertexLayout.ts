import {
  SATELLITE_INSTANCE_ATTRIBUTES,
  SATELLITE_INSTANCE_STRIDE,
} from '../../data/satelliteInstanceLayout.constants';

/** The per-satellite instance stream both pipelines read. */
export const SATELLITE_INSTANCE_VERTEX_LAYOUT: GPUVertexBufferLayout = {
  arrayStride: SATELLITE_INSTANCE_STRIDE,
  stepMode: 'instance',
  attributes: [...SATELLITE_INSTANCE_ATTRIBUTES],
};
