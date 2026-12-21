import { MESH_VERTEX_SLOTS } from '../../../../../../data/mesh/meshVertexSlots';

/** One buffer per attribute array, in `@location` order: the upload and the pipeline share `MESH_VERTEX_SLOTS`. */
export const MESH_BODY_VERTEX_LAYOUT: GPUVertexBufferLayout[] = MESH_VERTEX_SLOTS.map(
  (slot, location) => ({
    arrayStride: slot.bytes,
    attributes: [{ shaderLocation: location, offset: 0, format: slot.format }],
  }),
);
