import {
  GALAXY_POINT_VERTEX_ATTRIBUTES,
  POINT_STRIDE,
} from '../../data/galaxyPointVertexLayout.constants';

/** The per-instance stream both the colour and the pick pipeline declare. */
export const GALAXY_POINT_VERTEX_LAYOUT: GPUVertexBufferLayout = {
  arrayStride: POINT_STRIDE,
  stepMode: 'instance',
  // Spread because `@webgpu/types` declares the field mutable while the canonical export is readonly.
  attributes: [...GALAXY_POINT_VERTEX_ATTRIBUTES],
};
