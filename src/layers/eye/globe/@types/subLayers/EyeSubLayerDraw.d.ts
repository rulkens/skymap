import type { EyeGpuMesh } from '../EyeGpuMesh';

/** One sub-layer's GPU side: records its meshes into the eye's pass, and frees them. */
export type EyeSubLayerDraw = {
  readonly draw: (pass: GPURenderPassEncoder) => void;
  /** Its meshes, which the renderer draws again as inner walls while a cut is active. */
  readonly meshes: readonly EyeGpuMesh[];
  readonly destroy: () => void;
};
