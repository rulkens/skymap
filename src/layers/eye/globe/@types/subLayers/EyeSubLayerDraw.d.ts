import type { EyeGpuMesh } from '../EyeGpuMesh';
import type { EyeDrawFlags } from './EyeDrawFlags';

/** One sub-layer's GPU side: records its meshes into the eye's pass, and frees them. */
export type EyeSubLayerDraw = {
  /** `flags` is the whole draw's: its `subLayers` say what else it includes (a sub-layer may make
   * room for another's). */
  readonly draw: (pass: GPURenderPassEncoder, flags: EyeDrawFlags) => void;
  /** The meshes the renderer draws again as inner walls under a cut; a sub-layer that draws its
   * own walls leaves those out. */
  readonly meshes: readonly EyeGpuMesh[];
  /** Its own draw shades both faces, so a cut's dark inner-wall pass skips its meshes; otherwise
   * the renderer draws their back faces again as inner walls while a cut is active. */
  readonly twoSided: boolean;
  /** Its pipelines blend (`EyePipelineVariant.blended`): recorded after every opaque draw and the
   * cut face, so what it covers is already there. */
  readonly blended?: boolean;
  /** Its surfaces where they fade out round the camera (clip.wesl `nearPresence`), blended:
   * recorded after every other draw, since the camera is passing through them. */
  readonly drawNear?: (pass: GPURenderPassEncoder) => void;
  /** True while a file its draws asked for is still on its way (the shot hook waits on it). */
  readonly loading?: () => boolean;
  readonly destroy: () => void;
};
