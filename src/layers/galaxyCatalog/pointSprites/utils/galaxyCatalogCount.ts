import { POINT_STRIDE } from '../data/galaxyPointVertexLayout.constants';

/** The galaxies in a baked vertex buffer, which holds exactly `POINT_STRIDE` bytes of each. */
export function galaxyCatalogCount(vertexBuffer: GPUBuffer): number {
  return vertexBuffer.size / POINT_STRIDE;
}
