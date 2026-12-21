import { MESH_VERTEX_SLOTS } from '../../../../../../data/mesh/meshVertexSlots';

/** The position stream alone: the depth pass reads nothing else. */
export const MESH_SHADOW_VERTEX_LAYOUT: GPUVertexBufferLayout[] = [
  {
    arrayStride: MESH_VERTEX_SLOTS[0].bytes,
    attributes: [{ shaderLocation: 0, offset: 0, format: MESH_VERTEX_SLOTS[0].format }],
  },
];
