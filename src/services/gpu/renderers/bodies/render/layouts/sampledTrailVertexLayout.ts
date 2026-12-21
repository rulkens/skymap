import { SAMPLED_TRAIL_VERTEX_STRIDE } from '../../data/sampledTrailVertexStride.constants';

/** A segment's `a` end is locations 0-1 and its `b` end 2-3 (`sampledTrail/io.wesl`), both read from one buffer. */
function endpoint(firstLocation: number): GPUVertexBufferLayout {
  return {
    arrayStride: SAMPLED_TRAIL_VERTEX_STRIDE,
    stepMode: 'instance',
    attributes: [
      { shaderLocation: firstLocation, offset: 0, format: 'float32x3' },
      { shaderLocation: firstLocation + 1, offset: 12, format: 'float32x3' },
    ],
  };
}

export const SAMPLED_TRAIL_VERTEX_LAYOUT: readonly GPUVertexBufferLayout[] = [
  endpoint(0),
  endpoint(2),
];
