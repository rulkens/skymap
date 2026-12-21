import type { MeshShadowLayer } from './MeshShadowLayer';

/**
 * What the mesh sun-shadow array's layers hold, as `encodeMeshShadows` last left them: CPU
 * bookkeeping the engine owns (`state.meshShadows`), read by the draws that sample the array.
 * `layers` is each layer's holder, null when free; `ranked` the held ones nearest the camera
 * first, the order ground casters are taken in.
 */
export type MeshShadowLedger = {
  layers: (MeshShadowLayer | null)[];
  ranked: readonly MeshShadowLayer[];
};
