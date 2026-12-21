import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import type { ImagePlaneBasis } from '../../../../@types/camera/pose/ImagePlaneBasis';

/** The horizon shell's per-draw working memory, allocated once: the uniform words and the camera-basis vectors. */
export type HorizonShellScratch = {
  readonly f32: Float32Array;
  readonly posGpc: Vec3;
  readonly fwd: Vec3;
  readonly rayAxis: Vec3;
  readonly upRef: Vec3;
  readonly basis: ImagePlaneBasis;
};
