import { POINTS_RECORD_BYTES } from '../../../../scene-recon/pack/pointCloudFormat';

/** One `points.bin` record per instance: position, then packed colour. */
export const LIDAR_POINT_VERTEX_LAYOUT: GPUVertexBufferLayout = {
  arrayStride: POINTS_RECORD_BYTES,
  stepMode: 'instance',
  attributes: [
    { shaderLocation: 0, offset: 0, format: 'float32x3' },
    { shaderLocation: 1, offset: 12, format: 'unorm8x4' },
  ],
};
