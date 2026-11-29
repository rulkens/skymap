import type { EyeMeshPart } from '../../../../../@types/eye/EyeMeshPart';

/** One primitive of a GLB node a sub-layer owns, as the file has it. */
export type EyeSurface = EyeMeshPart & {
  readonly node: string;
  /** Its material's name, or null when the primitive has none. */
  readonly material: string | null;
  /** TEXCOORD_0, uv per vertex, or null when the primitive has none. */
  readonly uvs: Float32Array | null;
  /** _OCCLUSION, two per vertex: the ambient light's unoccluded share without the muscles and with
   * them (blender/ambient_occlusion.py), or null when the primitive has none. */
  readonly occlusion: Float32Array | null;
};
