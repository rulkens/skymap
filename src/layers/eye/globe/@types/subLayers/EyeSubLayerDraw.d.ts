import type { EyeGpuMesh } from '../EyeGpuMesh';

/** One sub-layer's GPU side: records its meshes into the eye's pass, and frees them. */
export type EyeSubLayerDraw = {
  readonly draw: (pass: GPURenderPassEncoder) => void;
  readonly meshes: readonly EyeGpuMesh[];
  /** Its own draw shades both faces, so a cut's dark inner-wall pass skips its meshes; otherwise
   * the renderer draws their back faces again as inner walls while a cut is active. */
  readonly twoSided: boolean;
  /** Its pipelines blend (`EyePipelineVariant.blended`): recorded after every opaque draw and the
   * cut face, so what it covers is already there. */
  readonly blended?: boolean;
  /** True while a file its draws asked for is still on its way (the shot hook waits on it). */
  readonly loading?: () => boolean;
  readonly destroy: () => void;
};
